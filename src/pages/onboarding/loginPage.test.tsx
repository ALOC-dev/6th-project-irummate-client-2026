import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { runtime } from '@shared/platform';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';
import { screenHeading } from '@test/screenHeading';

const slow = { timeout: 5000 };

// Apple 버튼은 iOS 앱에서만 보인다. 기본값은 iOS로 두고, 다른 기기는 테스트에서 바꾼다.
async function openLogin(platform: 'ios' | 'android' | 'web' = 'ios') {
  vi.spyOn(runtime, 'platform').mockReturnValue(platform);
  setSessionScenario({ session: 'anonymous' });
  const user = userEvent.setup();
  const view = renderWithProviders({ route: paths.login });
  await screen.findByRole('heading', { name: screenHeading('ON-01') }, slow);
  return { ...view, user };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('로그인 화면의 소셜 로그인 버튼', () => {
  it('카카오가 위, Apple이 아래에 있다', async () => {
    await openLogin();
    const kakao = screen.getByRole('button', { name: '카카오 로그인' });
    const apple = screen.getByRole('button', { name: 'Apple로 등록' });
    // 문서 순서상 카카오 버튼이 Apple 버튼보다 앞에 온다.
    expect(kakao.compareDocumentPosition(apple) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('Apple 버튼을 눌러도 로그인 동작을 붙이기 전까지는 아무 안내 없이 로그인 화면에 남는다', async () => {
    const { user, router } = await openLogin();
    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.login);
  });

  it.each(['android', 'web'] as const)('%s에서는 Apple 버튼이 보이지 않는다', async (platform) => {
    await openLogin(platform);
    expect(screen.getByRole('button', { name: '카카오 로그인' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apple로 등록' })).not.toBeInTheDocument();
  });
});
