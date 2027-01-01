import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { photoPicker } from '@shared/platform';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';
import { screenHeading } from '@test/screenHeading';

const slow = { timeout: 5000 };
const SHEET = '인증은 나중에 할까요?';

async function expectScreen(screenId: string) {
  return screen.findByRole('heading', { name: screenHeading(screenId) }, slow);
}

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem('irummate.proofExampleSeen', 'true');
  URL.createObjectURL = vi.fn(() => 'blob:proof-preview');
  URL.revokeObjectURL = vi.fn();
});

describe('기숙사 인증 건너뛰기', () => {
  it('안내를 본 뒤 닉네임을 정하면 홈으로 가고, 뒤로가기나 다시 열기로 가입 화면이 나오지 않는다', async () => {
    setSessionScenario({ session: 'onboarding', stage: 'certification' });
    const user = userEvent.setup();
    const { router, unmount } = renderWithProviders({ route: paths.entry });
    await expectScreen('ON-05');

    await user.click(screen.getByRole('button', { name: '건너뛰기' }));
    const sheet = await screen.findByRole('dialog', { name: SHEET });
    expect(router.state.location.search).toBe('?skip=1');
    expect(sheet).toHaveTextContent('매칭을 이용하려면 기숙사 인증이 필요해요. 매칭 탭에서 원할 때 인증할 수 있어요.');
    expect(router.state.location.pathname).toBe(paths.onboarding.certification);
    await user.click(within(sheet).getByRole('button', { name: '나중에 인증하기' }));

    // 건너뛰어도 닉네임은 정해야 한다. 닉네임 화면에서 뒤로 가도 인증 화면은 열리지 않는다.
    await expectScreen('ON-06');
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe(paths.onboarding.nickname);
    await user.type(screen.getByRole('textbox', { name: '닉네임' }), '이룸');
    await user.click(screen.getByRole('button', { name: '다음' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '좋아요' }));

    await expectScreen('HM-01');
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe(paths.home);
    unmount();

    const reopened = renderWithProviders({ route: paths.entry });
    await expectScreen('HM-01');
    expect(reopened.router.state.location.pathname).toBe(paths.home);
  });

  it('지금 인증하기를 누르면 시트만 닫힌다', async () => {
    setSessionScenario({ session: 'onboarding', stage: 'certification' });
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.entry });
    await expectScreen('ON-05');

    await user.click(screen.getByRole('button', { name: '건너뛰기' }));
    await user.click(within(await screen.findByRole('dialog', { name: SHEET })).getByRole('button', { name: '지금 인증하기' }));

    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(router.state.location.pathname).toBe(paths.onboarding.certification);
  });

  it('매칭 탭에서 인증하러 가면 단계 표시·건너뛰기가 없고, 뒤로 가면 매칭 탭이다', async () => {
    setSessionScenario({ session: 'uncertified' });
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.match });
    await user.click(await screen.findByRole('button', { name: '기숙사 인증하기' }, slow));
    await expectScreen('ON-05');

    expect(screen.queryByRole('button', { name: '건너뛰기' })).not.toBeInTheDocument();
    expect(screen.queryByRole('progressbar', { name: '진행 단계' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.match));
  });

  it('매칭 탭에서 인증을 요청하면 홈으로 가고, 매칭 탭은 심사 중 안내로 바뀐다', async () => {
    vi.spyOn(photoPicker, 'pickOne').mockResolvedValue(new File(['x'], 'room.png', { type: 'image/png' }));
    setSessionScenario({ session: 'uncertified' });
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.match });
    await user.click(await screen.findByRole('button', { name: '기숙사 인증하기' }, slow));
    await expectScreen('ON-05');
    await user.click(screen.getByRole('button', { name: /앨범에서 선택/ }));
    await screen.findByRole('img', { name: '업로드한 합격 화면' });
    const uploads: string[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.url.includes('/presigned-url')) uploads.push(request.url);
    });
    await user.click(screen.getByRole('button', { name: '인증 요청 보내기' }));

    // 동의 전에는 업로드 주소를 부르지 않는다.
    const consent = await screen.findByRole('dialog', { name: '기숙사 인증 이미지 수집·이용 동의' });
    await user.click(await within(consent).findByRole('checkbox', { name: /기숙사 인증 자료의 수집·이용/ }));
    expect(uploads).toEqual([]);
    await user.click(within(consent).getByRole('button', { name: '동의하고 계속하기' }));

    await expectScreen('HM-01');
    await act(() => router.navigate(paths.match));
    expect(await screen.findByRole('heading', { name: '기숙사 인증을 확인하고 있어요' })).toBeInTheDocument();
  });
});
