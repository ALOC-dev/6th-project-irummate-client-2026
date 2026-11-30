import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { fail } from '@test/msw/handlers/envelope';
import { resetMswAiConsent } from '@test/msw/handlers/terms';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';

import { PrivacySettingsSheet } from './PrivacySettingsSheet';

const LABEL = '인증 사진 AI 학습 활용 동의';

function renderSheet() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={queryClient}>
      <PrivacySettingsSheet open onClose={() => {}} />
    </QueryClientProvider>,
  );
  return { user };
}

beforeEach(() => {
  // 로그인된 상태 흉내: 통신 계층이 MSW 접근 토큰을 붙이게 한다(auth feature 없이).
  registerAuthHandlers({
    getAccessToken: () => mswAccessToken,
    setAccessToken: () => {},
    clearAccessToken: () => {},
    onAuthExpired: () => {},
    onTokenRefreshed: () => {},
  });
  setSessionScenario({ session: 'certified' });
});

afterEach(() => {
  resetMswAiConsent();
});

describe('PrivacySettingsSheet', () => {
  it('가입 때 거부했으면 꺼진 채로 보이고, 켜면 동의·끄면 철회가 서버에 남는다', async () => {
    const actions: unknown[] = [];
    server.events.on('request:start', async ({ request }) => {
      if (request.method === 'PUT') actions.push(((await request.clone().json()) as { action: unknown }).action);
    });
    const { user } = renderSheet();
    const toggle = await screen.findByRole('switch', { name: LABEL });
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).toHaveAttribute('aria-checked', 'false');

    await user.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'true'));
    await waitFor(() => expect(toggle).toBeEnabled());
    await user.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'false'));

    await waitFor(() => expect(actions).toEqual(['AGREE', 'WITHDRAW']));
    server.events.removeAllListeners('request:start');
  });

  it('서버가 거절하면 스위치를 되돌리고 문구를 보인다', async () => {
    server.use(
      http.put('*/api/privacy/consents/AI_CERT_TRAINING', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')),
    );
    const { user } = renderSheet();
    const toggle = await screen.findByRole('switch', { name: LABEL });
    await waitFor(() => expect(toggle).toBeEnabled());

    await user.click(toggle);

    expect(await screen.findByRole('alert')).toHaveTextContent('설정을 바꾸지 못했어요');
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'false'));
  });

  it('보기를 누르면 동의서 본문을 펼친다', async () => {
    const { user } = renderSheet();
    const view = await screen.findByRole('button', { name: '보기' });

    await user.click(view);

    expect(screen.getByRole('button', { name: '접기' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/본문을 준비하고 있어요/)).toBeInTheDocument();
  });
});
