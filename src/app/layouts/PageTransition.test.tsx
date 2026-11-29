import { act, render, screen } from '@testing-library/react';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { paths } from '../router/paths';
import { PageTransition, type PageTransitionVariant } from './PageTransition';

let calls: Keyframe[][] = [];

beforeEach(() => {
  calls = [];
  HTMLElement.prototype.animate = vi.fn(function animate(keyframes: Keyframe[]) {
    calls.push(keyframes);
    return { cancel: vi.fn() } as unknown as Animation;
  }) as unknown as HTMLElement['animate'];
});

afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'animate');
  vi.unstubAllGlobals();
});

function renderAt(variant: PageTransitionVariant) {
  const router = createMemoryRouter(
    [{
      element: <PageTransition variant={variant}><Outlet /></PageTransition>,
      children: [
        { path: paths.chats, element: <p>가 화면</p> },
        { path: paths.notifications, element: <p>나 화면</p> },
      ],
    }],
    { initialEntries: [paths.chats] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const translateOf = (keyframes: Keyframe[] | undefined) => keyframes?.[0]?.transform;

describe('PageTransition', () => {
  // 앱 첫 화면은 움직이지 않는다. 모듈 안 표시라 이 파일의 첫 렌더에서만 확인할 수 있다.
  it('앱 첫 화면은 움직이지 않는다', () => {
    renderAt('slide');
    expect(screen.getByText('가 화면')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('쌓이는 화면은 들어갈 때 오른쪽에서, 뒤로 가면 왼쪽에서 들어온다', async () => {
    const router = renderAt('slide');
    calls = [];

    await act(() => router.navigate(paths.notifications));
    expect(translateOf(calls.at(-1))).toBe('translateX(36px)');

    await act(() => router.navigate(-1));
    expect(screen.getByText('가 화면')).toBeInTheDocument();
    expect(translateOf(calls.at(-1))).toBe('translateX(-36px)');
  });

  it('탭끼리는 제자리에서 나타나고, 뒤로 가기는 왼쪽에서 들어온다', async () => {
    const router = renderAt('fade');
    calls = [];

    await act(() => router.navigate(paths.notifications));
    expect(calls.at(-1)).toEqual([{ opacity: 0 }, { opacity: 1 }]);

    await act(() => router.navigate(-1));
    expect(translateOf(calls.at(-1))).toBe('translateX(-36px)');
  });

  it('검색값만 바뀌면 움직이지 않는다', async () => {
    const router = renderAt('slide');
    calls = [];
    await act(() => router.navigate({ pathname: paths.chats, search: '?category=mate' }));
    expect(calls).toHaveLength(0);
  });

  it('움직임 줄이기 설정이면 움직이지 않는다', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce'), media: query }));
    const router = renderAt('slide');
    calls = [];
    await act(() => router.navigate(paths.notifications));
    expect(calls).toHaveLength(0);
  });
});
