import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { createMswScheduleReviews } from '@test/msw/fixtures/adminOperations';
import { setMswScheduleReviews } from '@test/msw/handlers/adminSchedules';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';

beforeAll(async () => {
  await Promise.all([import('./AdminDormitorySchedulesPage'), import('./AdminHomePage')]);
});

beforeEach(() => {
  setSessionScenario({ session: 'admin' });
});

afterEach(() => {
  server.events.removeAllListeners('request:start');
});

const REVIEWS = `${paths.admin.dormitorySchedules}?tab=reviews`;
const main = () => within(screen.getByRole('main'));

async function openReviews() {
  const rendered = renderWithProviders({ route: REVIEWS });
  await screen.findByRole('heading', { name: '생활관 일정' });
  return rendered;
}

// 검토 목록 요청의 afterId를 모은다.
function recordAfterIds() {
  const afterIds: Array<string | null> = [];
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname.endsWith('/extractions')) afterIds.push(url.searchParams.get('afterId'));
  });
  return afterIds;
}

describe('AD-08 추출 검토 탭', () => {
  it('검토 이유와 추출 후보를 글자로 보여 준다', async () => {
    await openReviews();
    const card = (await main().findByRole('heading', { name: '2027학년도 1학기 생활관 입사 안내(수정)' })).closest('li');
    const view = within(card!);
    expect(view.getByText('공지 내용이 바뀌었어요')).toBeInTheDocument();
    expect(view.getByText('1학기 입사일')).toBeInTheDocument();
    expect(view.getByText('입사 · 2027-02-27 09:00 · 1학기 입사생')).toBeInTheDocument();
    expect(view.getByText('기존 일정과 중복되는지 확인해주세요.')).toBeInTheDocument();
    expect(view.getByRole('button', { name: '원문 공지 보기' })).toBeInTheDocument();
    expect(main().getByText('일정 정보가 분명하지 않아요')).toBeInTheDocument();
  });

  it('일정 모양이 아닌 결과는 원문 그대로 보여 준다', async () => {
    const [first] = createMswScheduleReviews();
    setMswScheduleReviews([{ ...first!, schedules: [{ note: '<b>날짜 확인</b>' }] }]);
    await openReviews();
    expect(await main().findByText(/"note": "<b>날짜 확인<\/b>"/)).toBeInTheDocument();
    expect(document.querySelector('b')).toBeNull();
  });

  it('검토 완료하면 목록에서 빠진다', async () => {
    const user = userEvent.setup();
    await openReviews();
    await main().findByText('동계 잔류 기간');
    const buttons = main().getAllByRole('button', { name: '검토 완료' });
    await user.click(buttons[1]!);
    expect(await screen.findByText('검토 완료로 바꿨어요')).toBeInTheDocument();
    await waitFor(() => expect(main().queryByText('동계 잔류 기간')).not.toBeInTheDocument());
    expect(main().getByText('1학기 입사일')).toBeInTheDocument();
  });

  it('50건이 차면 더 보기로 다음 쪽(마지막 번호 뒤)을 읽는다', async () => {
    const [first] = createMswScheduleReviews();
    setMswScheduleReviews(
      Array.from({ length: 51 }, (_, i) => ({ ...first!, id: 100 + i, noticeTitle: `공지 ${i + 1}` })),
    );
    const afterIds = recordAfterIds();
    const user = userEvent.setup();
    await openReviews();
    await main().findByRole('heading', { name: '공지 50' });
    expect(main().queryByRole('heading', { name: '공지 51' })).not.toBeInTheDocument();

    await user.click(main().getByRole('button', { name: '더 보기' }));
    expect(await main().findByRole('heading', { name: '공지 51' })).toBeInTheDocument();
    expect(afterIds).toEqual(['0', '149']);
    expect(main().queryByRole('button', { name: '더 보기' })).not.toBeInTheDocument();
  });

  it('검토할 건이 없으면 안내한다', async () => {
    setMswScheduleReviews([]);
    await openReviews();
    expect(await main().findByText('검토할 일정이 없어요')).toBeInTheDocument();
  });
});

describe('AD-01 관리자 홈 일정 추출 검토', () => {
  it('검토 건수를 보여 주고, 누르면 추출 검토 탭으로 간다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.admin.home });
    const todo = await screen.findByRole('region', { name: '처리할 일' });
    await user.click(await within(todo).findByRole('button', { name: /^일정 추출 검토\s*2건$/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.admin.dormitorySchedules));
    expect(router.state.location.search).toBe('?tab=reviews');
  });
});
