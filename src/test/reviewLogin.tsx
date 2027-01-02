import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeEach, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { env } from '@shared/config/env';
import { runtime } from '@shared/platform';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';
import { screenHeading } from '@test/screenHeading';

// 심사용 계정 로그인 시험(pages/onboarding/reviewLogin*.test.tsx)이 같이 쓰는 준비 코드.

export const slow = { timeout: 5000 };
export const REVIEW_ID = 'irummate.review.c@irummate.com';

// 시험 동안 출시 앱 빌드처럼 심사용 로그인을 보이게 한다.
export function setupReleaseBuild() {
  const original = env.showReviewLogin;
  beforeEach(() => {
    Object.assign(env, { showReviewLogin: true });
  });
  afterEach(() => {
    Object.assign(env, { showReviewLogin: original });
    vi.restoreAllMocks();
  });
}

// 심사용 로그인 요청을 세고, 풀어 줄 때까지 붙잡는다. 풀리면 기본 MSW 처리(성공·실패 판정)로 넘어간다.
export function holdReviewLogin() {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const calls = { count: 0 };
  server.use(
    http.post('*/api/auth/review/login', async () => {
      calls.count += 1;
      await gate;
    }),
  );
  return { calls, release };
}

export interface OpenOptions {
  route?: string;
  history?: string[];
  platform?: 'android' | 'ios';
}

// 서버 접근 토큰 모양(JWT). subject에 사용자 id가 들어 있다. 서명은 가짜다.
export function fakeJwt(subject: string): string {
  const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=+$/, '');
  return `${encode({ alg: 'HS256' })}.${encode({ sub: subject })}.signature`;
}

export async function openLogin(options: OpenOptions = {}) {
  vi.spyOn(runtime, 'platform').mockReturnValue(options.platform ?? 'android');
  setSessionScenario({ session: 'anonymous' });
  const user = userEvent.setup();
  const view = renderWithProviders({ route: options.route ?? paths.login, history: options.history });
  await screen.findByRole('heading', { name: screenHeading('ON-01') }, slow);
  return { ...view, user };
}

export async function openSheet(options?: OpenOptions) {
  const view = await openLogin(options);
  await view.user.click(screen.getByRole('button', { name: '심사용 계정 로그인' }));
  const sheet = await screen.findByRole('dialog', { name: '심사용 계정 로그인' });
  return { ...view, sheet };
}

export async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>, sheet: HTMLElement, password = 'test-password') {
  await user.type(within(sheet).getByLabelText('아이디'), REVIEW_ID);
  await user.type(within(sheet).getByLabelText('비밀번호'), password);
  await user.click(within(sheet).getByRole('button', { name: '로그인' }));
}
