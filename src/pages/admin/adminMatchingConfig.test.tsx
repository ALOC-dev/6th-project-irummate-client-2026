import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { fail } from '@test/msw/handlers/envelope';
import { setMswMatchingPeriod, setMswMatchingPhase } from '@test/msw/handlers/roommateSurvey';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';

beforeAll(async () => {
  await import('./AdminMatchingConfigPage');
});

beforeEach(() => {
  setSessionScenario({ session: 'admin' });
  setMswMatchingPeriod({
    surveyStartDate: '2027-02-01T09:00',
    matchStartDate: '2027-02-10T09:00',
    matchEndDate: '2027-02-20T18:00',
  });
});

afterEach(() => {
  server.events.removeAllListeners('request:start');
});

const field = (label: string) => screen.getByLabelText(label);
const change = (label: string, value: string) => fireEvent.change(field(label), { target: { value } });

// 일정 저장 요청의 본문을 모은다.
function recordSaves() {
  const bodies: unknown[] = [];
  server.events.on('request:start', ({ request }) => {
    if (request.method !== 'PATCH') return;
    void request.clone().json().then((body: unknown) => bodies.push(body));
  });
  return bodies;
}

describe('AD-07 매칭 일정', () => {
  it('지금 일정을 입력 칸에 채우고, 바꾸지 않으면 저장할 수 없다', async () => {
    renderWithProviders({ route: paths.admin.matchingConfig });
    expect(await screen.findByDisplayValue('2027-02-01T09:00')).toBe(field('설문 시작'));
    expect(field('매칭 시작')).toHaveValue('2027-02-10T09:00');
    expect(field('매칭 종료')).toHaveValue('2027-02-20T18:00');
    expect(screen.getByRole('button', { name: '저장하기' })).toBeDisabled();
  });

  it('바꾼 일정을 확인 창 뒤에 저장한다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.admin.matchingConfig });
    await screen.findByDisplayValue('2027-02-01T09:00');
    const bodies = recordSaves();

    change('매칭 종료', '2027-02-25T18:00');
    await user.click(screen.getByRole('button', { name: '저장하기' }));
    await waitFor(() => expect(router.state.location.search).toBe('?confirm=save'));
    const dialog = await screen.findByRole('alertdialog', { name: '매칭 일정을 바꿀까요?' });
    expect(dialog).toHaveTextContent('매칭 2027.02.10 09:00 ~ 2027.02.25 18:00');
    expect(bodies).toEqual([]);

    await user.click(within(dialog).getByRole('button', { name: '저장하기' }));
    expect(await screen.findByText('매칭 일정을 저장했어요')).toBeInTheDocument();
    expect(bodies).toEqual([
      { surveyStartDate: '2027-02-01T09:00', matchStartDate: '2027-02-10T09:00', matchEndDate: '2027-02-25T18:00' },
    ]);
    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(field('매칭 종료')).toHaveValue('2027-02-25T18:00');
  });

  it('순서가 틀리면 확인 창을 열지 않고 칸에 알린다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.admin.matchingConfig });
    await screen.findByDisplayValue('2027-02-01T09:00');

    change('매칭 종료', '2027-02-10T09:00');
    await user.click(screen.getByRole('button', { name: '저장하기' }));
    expect(screen.getByText('매칭 종료는 매칭 시작보다 뒤여야 해요')).toBeInTheDocument();
    expect(field('매칭 종료')).toHaveAttribute('aria-invalid', 'true');
    expect(router.state.location.search).toBe('');
  });

  it('아직 일정이 없으면 안내하고 빈 칸으로 연다', async () => {
    setMswMatchingPhase('unset');
    renderWithProviders({ route: paths.admin.matchingConfig });
    expect(await screen.findByText(/^아직 정한 일정이 없어요/)).toBeInTheDocument();
    expect(field('설문 시작')).toHaveValue('');
  });

  it('서버가 거절하면 확인 창에 이유를 보여 준다', async () => {
    const user = userEvent.setup();
    server.use(http.patch('*/api/admin/match/config', () => fail(400, 'INVALID_INPUT', '입력값이 올바르지 않습니다.')));
    renderWithProviders({ route: paths.admin.matchingConfig });
    await screen.findByDisplayValue('2027-02-01T09:00');
    change('매칭 종료', '2027-02-25T18:00');
    await user.click(screen.getByRole('button', { name: '저장하기' }));
    const dialog = await screen.findByRole('alertdialog', { name: '매칭 일정을 바꿀까요?' });
    await user.click(within(dialog).getByRole('button', { name: '저장하기' }));
    expect(await within(dialog).findByText('일정 순서와 형식을 다시 확인해 주세요')).toBeInTheDocument();
  });

  it('불러오지 못하면 다시 시도할 수 있다', async () => {
    server.use(http.get('*/api/matching/config', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    renderWithProviders({ route: paths.admin.matchingConfig });
    expect(await screen.findByText('매칭 일정을 불러오지 못했어요')).toBeInTheDocument();
  });
});
