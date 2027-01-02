import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Outlet, RouterProvider, useLocation, useNavigationType } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { paths } from '../router/paths';
import { PageKeeper } from './PageKeeper';
import { TabLayout } from './TabLayout';

let scrollY = 0;
let scrollTo: ReturnType<typeof vi.fn>;
let fades: { element: HTMLElement; animation: { onfinish: (() => void) | null; cancel: () => void } }[] = [];

beforeEach(() => {
  scrollY = 0;
  fades = [];
  scrollTo = vi.fn();
  vi.stubGlobal('scrollTo', scrollTo);
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scrollY);
  HTMLElement.prototype.animate = vi.fn(function animate(this: HTMLElement) {
    const animation = { onfinish: null, cancel: vi.fn() };
    fades.push({ element: this, animation });
    return animation as unknown as Animation;
  }) as unknown as HTMLElement['animate'];
});

afterEach(() => {
  act(() => fades.at(-1)?.animation.onfinish?.());
  Reflect.deleteProperty(HTMLElement.prototype, 'animate');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function Root() {
  const location = useLocation();
  return <PageKeeper locationKey={location.key} pathname={location.pathname} navigationType={useNavigationType()}><Outlet /></PageKeeper>;
}

function renderTabs() {
  const router = createMemoryRouter([{
    element: <Root />,
    children: [{
      element: <TabLayout />,
      children: [
        { path: paths.home, element: <p key="home">홈 화면</p> },
        { path: paths.match, element: <p key="match">매칭 화면</p> },
        { path: paths.my, element: <p key="my">내 화면</p> },
      ],
    }],
  }], { initialEntries: [paths.home] });
  render(<RouterProvider router={router} />);
  return { router, user: userEvent.setup() };
}

const covers = () => document.querySelectorAll('.page-underlay-fading');
const tab = (name: string) => screen.getByRole('button', { name });

it('새 탭이 바로 보이고, 떠난 탭은 그 위에서 사라진 뒤 치워진다', async () => {
  const { user } = renderTabs();
  await user.click(tab('매칭'));

  expect(screen.getByText('매칭 화면').closest('.page-underlay')).toBeNull();
  expect(covers()).toHaveLength(1);
  expect(covers()[0]).toContainElement(screen.getByText('홈 화면'));
  // 투명도는 덮개만 바뀐다.
  expect(fades.map(({ element }) => element)).toEqual([covers()[0]]);

  act(() => fades[0]!.animation.onfinish?.());
  expect(covers()).toHaveLength(0);
  expect(screen.queryByText('홈 화면')).not.toBeInTheDocument();
});

it('빠르게 옮겨도 덮개는 하나만 남는다', async () => {
  const { user } = renderTabs();
  await user.click(tab('매칭'));
  await user.click(tab('MY'));

  expect(covers()).toHaveLength(1);
  expect(covers()[0]).toContainElement(screen.getByText('매칭 화면'));
});

it('탭마다 보던 자리로 돌아가고, 처음 여는 탭은 맨 위다', async () => {
  const { user } = renderTabs();
  scrollY = 320;
  await user.click(tab('매칭'));
  expect(scrollTo).toHaveBeenLastCalledWith(0, 0);

  scrollY = 0;
  await user.click(tab('홈'));
  expect(scrollTo).toHaveBeenLastCalledWith(0, 320);
});

it('열린 탭을 다시 누르면 맨 위로 올리고, 기록은 쌓지 않는다', async () => {
  const { router, user } = renderTabs();
  const key = router.state.location.key;
  await user.click(tab('홈'));
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' });
  expect(router.state.location.key).toBe(key);
});

it('움직임 줄이기 설정이면 덮지 않고 바로 바꾼다', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce'), media: query }));
  const { user } = renderTabs();
  await user.click(tab('매칭'));
  expect(covers()).toHaveLength(0);
  expect(screen.getByText('매칭 화면')).toBeInTheDocument();
});
