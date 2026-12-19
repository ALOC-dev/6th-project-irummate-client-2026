import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { paths, routePatterns } from '@app/router/paths';
import { PROFILE_COPY } from '@features/roommate';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';
import { renderWithProviders } from '@test/renderWithProviders';

import MateProfilePage from './MateProfilePage';

// 프로필 화면의 주소 기록: 제외·뒤로 버튼 뒤 어디로 가는지.
// 카드 이름은 닉네임 기능 전까지 대체 문구다.
const NAME = '닉네임';

function open(mateId: string) {
  const view = renderWithProviders({
    route: paths.mateProfile(mateId),
    routes: [
      { path: routePatterns.mateProfile, element: <MateProfilePage /> },
      { path: paths.match, element: <p>매칭 탭</p> },
    ],
  });
  return { ...view, user: userEvent.setup() };
}

beforeEach(() => {
  setSessionScenario({ session: 'certified' });
  window.sessionStorage.clear();
});

describe('주소 기록', () => {
  // 매칭 탭(필터 적용)에서 프로필을 연 상태
  async function openFromMatch(mateId: string) {
    const view = open(mateId);
    await act(async () => {
      await view.router.navigate(`${paths.match}?filter=likedMe`, { replace: true });
      await view.router.navigate(paths.mateProfile(mateId));
    });
    return view;
  }

  async function exclude(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: PROFILE_COPY.exclude }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: PROFILE_COPY.excludeConfirm }));
  }

  const expectBackAtMatch = async (router: ReturnType<typeof open>['router']) => {
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.match));
    expect(router.state.location.search).toBe('?filter=likedMe');
    expect(router.state.historyAction).toBe('POP');
    expect(window.sessionStorage.getItem('irummate.oneTimeToast')).toBe(PROFILE_COPY.excludedToast(NAME));
  };

  it('매칭 탭에서 와서 제외하면 시트·프로필 기록을 건너뛰어 돌아간다', async () => {
    const { user, router } = await openFromMatch('mate-today-1');
    await exclude(user);
    await expectBackAtMatch(router);
  });

  it('요청 중에 시트를 뒤로가기로 닫아도 한 화면 더 지나치지 않는다', async () => {
    server.use(
      http.patch('*/api/matching/requests', async () => {
        await delay(300);
        return HttpResponse.json({ status: 200, code: 'OK', message: 'OK', data: null, errors: null });
      }),
    );
    const { user, router } = await openFromMatch('mate-today-1');
    await exclude(user);
    await act(async () => {
      await router.navigate(-1);
    });
    await expectBackAtMatch(router);
  });

  it('주소로 바로 연 프로필은 탭을 바꿔도 뒤로 버튼이 매칭 탭으로 간다', async () => {
    const { user, router } = open('mate-today-1');
    await user.click(await screen.findByRole('tab', { name: PROFILE_COPY.tabs.intro }));
    await user.click(screen.getByRole('button', { name: PROFILE_COPY.back }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.match));
  });
});
