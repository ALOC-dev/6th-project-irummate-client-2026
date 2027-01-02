import { act, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, Outlet, RouterProvider, useLocation, useNavigationType } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { runtime, type PlatformName } from '@shared/platform';

import { paths } from '../router/paths';
import { PageKeeper } from './PageKeeper';
import { detachPreviousPage } from './previousPage';
import { StackLayout } from './StackLayout';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  detachPreviousPage();
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.history.replaceState(null, '');
});

function renderStack(platform: PlatformName = 'ios', hasHistory = true) {
  vi.spyOn(runtime, 'platform').mockReturnValue(platform);
  // 메모리 라우터는 브라우저 기록을 쓰지 않아, 데이터 라우터가 남기는 기록 번호를 대신 넣는다.
  window.history.replaceState({ idx: hasHistory ? 1 : 0 }, '');
  const router = createMemoryRouter([
    {
      element: <StackLayout />,
      children: [
        { path: paths.chats, element: <p>채팅 목록</p> },
        { path: paths.notices, element: <p>전체 공지</p> },
      ],
    },
    { path: paths.home, element: <p>홈</p> },
  ], { initialEntries: [paths.chats, paths.notices], initialIndex: 1 });
  render(<RouterProvider router={router} />);
  return router;
}

const edge = () => screen.getByTestId('edge-swipe-back');
const page = () => screen.getByText('전체 공지').parentElement!;

// jsdom의 PointerEvent에는 좌표·시각이 없을 수 있어 직접 넣는다.
function pointer(type: string, clientX: number, clientY: number, timeStamp: number) {
  const event = new MouseEvent(type, { bubbles: true, clientX, clientY });
  Object.defineProperties(event, { pointerId: { value: 1 }, isPrimary: { value: true }, timeStamp: { value: timeStamp } });
  fireEvent(edge(), event);
}

/** 0.5초에 걸쳐 천천히 민다(튕기는 속도가 아님). */
function swipe(distance: number, end = 'pointerup') {
  pointer('pointerdown', 4, 300, 0);
  pointer('pointermove', 14, 300, 100);
  pointer('pointermove', 4 + distance, 300, 1000);
  pointer(end, 4 + distance, 300, 1010);
}

const settle = () => act(() => vi.advanceTimersByTimeAsync(500));

describe('EdgeSwipeBack', () => {
  it('손가락을 따라 화면이 옮겨지고, 충분히 밀면 이전 화면으로 간다', async () => {
    const router = renderStack();
    pointer('pointerdown', 4, 300, 0);
    pointer('pointermove', 124, 302, 200);
    expect(page().style.transform).toBe('translate3d(120px, 0, 0)');
    pointer('pointermove', 504, 302, 1200);
    pointer('pointerup', 504, 302, 1210);
    await settle();
    expect(router.state.location.pathname).toBe(paths.chats);
    expect(screen.getByText('채팅 목록').parentElement!.style.transform).toBe('');
  });

  it.each([
    ['조금만 밀면', () => swipe(60)],
    ['도중에 끊기면', () => swipe(600, 'pointercancel')],
  ])('%s 제자리로 돌아온다', async (_, run) => {
    const router = renderStack();
    run();
    await settle();
    expect(router.state.location.pathname).toBe(paths.notices);
    expect(page().style.transform).toBe('');
    expect(page()).not.toHaveClass('page-moving');
  });

  it('세로로 움직이면 스크롤에 맡긴다', () => {
    renderStack();
    pointer('pointerdown', 4, 300, 0);
    pointer('pointermove', 8, 340, 50);
    pointer('pointermove', 400, 340, 500);
    expect(page().style.transform).toBe('');
  });

  it('앞 화면 기록이 없으면 홈으로 간다', async () => {
    const router = renderStack('ios', false);
    swipe(600);
    await settle();
    expect(router.state.location.pathname).toBe(paths.home);
  });

  it.each(['android', 'web'] as const)('%s에는 두지 않는다', (platform) => {
    renderStack(platform);
    expect(screen.queryByTestId('edge-swipe-back')).not.toBeInTheDocument();
  });
});

describe('EdgeSwipeBack: 뒤에 비치는 이전 화면', () => {
  function Root() {
    const location = useLocation();
    return <PageKeeper locationKey={location.key} pathname={location.pathname} navigationType={useNavigationType()}><Outlet /></PageKeeper>;
  }

  const underlay = () => document.querySelector<HTMLElement>('.page-underlay');

  async function openNotices(platform: PlatformName = 'ios') {
    vi.spyOn(runtime, 'platform').mockReturnValue(platform);
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    window.history.replaceState({ idx: 0 }, '');
    const router = createMemoryRouter([{
      element: <Root />,
      children: [
        {
          element: <StackLayout />,
          children: [
            // 실제 화면처럼 서로 다른 DOM이 되도록 key를 다르게 둔다.
            { path: paths.chats, element: <p key="chats">채팅 목록</p> },
            { path: paths.notices, element: <p key="notices">전체 공지</p> },
          ],
        },
        { path: paths.login, element: <p>로그인</p> },
      ],
    }], { initialEntries: [paths.chats] });
    render(<RouterProvider router={router} />);
    const go = async (to: string | number, index: number) => {
      window.history.replaceState({ idx: index }, '');
      await act(() => (typeof to === 'number' ? router.navigate(to) : router.navigate(to)));
    };
    await go(paths.notices, 1);
    return { router, go };
  }

  it('평소에는 문서에 없고, 미는 동안 이전 화면이 뒤에서 따라온다', async () => {
    await openNotices();
    expect(screen.queryByText('채팅 목록')).not.toBeInTheDocument();

    pointer('pointerdown', 4, 300, 0);
    pointer('pointermove', 124, 302, 200);
    expect(underlay()).toContainElement(screen.getByText('채팅 목록'));
    expect(underlay()).toHaveClass('page-underlay-visible');
    expect(underlay()!.style.transform).toMatch(/^translate3d\(-/);
    expect(page()).toHaveClass('page-sliding');

    pointer('pointerup', 30, 302, 400);
    await settle();
    expect(underlay()).toBeNull();
    expect(page()).not.toHaveClass('page-sliding');
  });

  it('돌아온 뒤 다시 밀어도 이전 화면이 비친다', async () => {
    await openNotices();
    swipe(60);
    await settle();
    pointer('pointerdown', 4, 300, 2000);
    expect(underlay()).toContainElement(screen.getByText('채팅 목록'));
  });

  it('다 밀면 실제 화면이 그려질 때까지 덮어 두었다가 치운다', async () => {
    const { router } = await openNotices();
    swipe(700);
    window.history.replaceState({ idx: 0 }, '');
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(router.state.location.pathname).toBe(paths.chats);
    expect(underlay()).toBeNull();
    expect(screen.getAllByText('채팅 목록')).toHaveLength(1);
  });

  it('새로 들어간 화면은 맨 위에서 시작하고, 뒤로 오면 건드리지 않는다', async () => {
    const { go } = await openNotices();
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0);
    vi.mocked(window.scrollTo).mockClear();
    await go(-1, 0);
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('로그인 화면으로 나가면 보관한 화면을 버린다', async () => {
    const { go } = await openNotices();
    await go(paths.login, 2);
    await go(paths.notices, 3);
    window.history.replaceState({ idx: 1 }, '');
    pointer('pointerdown', 4, 300, 0);
    expect(underlay()).toBeNull();
  });

  it('검색값만 바뀐 기록에는 지금 화면의 DOM을 가져다 쓰지 않는다', async () => {
    const { go } = await openNotices();
    await go(`${paths.notices}?sheet=info`, 2);
    pointer('pointerdown', 4, 300, 0);
    expect(underlay()).toBeNull();
    expect(page()).toBeInTheDocument();
  });
});
