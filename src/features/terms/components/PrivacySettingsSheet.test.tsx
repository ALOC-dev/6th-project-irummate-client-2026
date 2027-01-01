import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { getMswFaqConsent, setMswFaqConsent } from '@test/msw/handlers/chat';
import { fail } from '@test/msw/handlers/envelope';
import { getMswFeatureConsent, setMswFeatureConsent } from '@test/msw/handlers/featureConsents';
import { getMswUsageAnalyticsConsent, resetMswAiConsent, setMswAiConsent, setMswUsageAnalyticsConsent } from '@test/msw/handlers/terms';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';

import { PrivacySettingsSheet } from './PrivacySettingsSheet';

const LABEL = '인증 사진 AI 학습 활용 동의';
const USAGE_LABEL = '서비스 이용 기록 분석 동의';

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
  // 기능별 동의가 없는 상태에서 시작한다.
  setSessionScenario({ session: 'uncertified' });
});

afterEach(() => {
  resetMswAiConsent();
  setMswFaqConsent(false);
});

describe('PrivacySettingsSheet', () => {
  it('처리방침의 철회 경로와 같은 이름으로 열린다', async () => {
    renderSheet();

    expect(await screen.findByRole('dialog', { name: '개인정보 동의 관리' })).toBeInTheDocument();
  });

  it('이룸봇에서 AI FAQ 국외이전에 동의했으면 보이고, 끄면 철회(현재 안내문 버전)가 서버에 남는다', async () => {
    setMswFaqConsent(true);
    const bodies: unknown[] = [];
    server.events.on('request:start', async ({ request }) => {
      if (request.method === 'PUT') bodies.push({ url: new URL(request.url).pathname, ...((await request.clone().json()) as object) });
    });
    const { user } = renderSheet();

    const faqSwitch = await screen.findByRole('switch', { name: 'AI FAQ 국외이전' });
    expect(faqSwitch).toBeChecked();
    expect(screen.queryByRole('switch', { name: LABEL })).not.toBeInTheDocument();

    await user.click(within(faqSwitch.closest('div.flex-col') as HTMLElement).getByRole('button', { name: '보기' }));
    expect(screen.getByText(/OpenAI OpCo/)).toBeInTheDocument();

    await user.click(faqSwitch);

    await waitFor(() => expect(getMswFaqConsent()).toBe(false));
    expect(bodies).toEqual([
      { url: '/api/privacy/consents/FAQ_OPENAI_TRANSFER', action: 'WITHDRAW', documentVersion: '1.0' },
    ]);
  });

  it('동의한 선택 항목이 없으면 항목 없이 안내만 보인다', async () => {
    renderSheet();

    expect(await screen.findByText('지금은 따로 설정할 선택 동의가 없어요.')).toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('기능별 동의는 결과를 확인한 뒤 철회하고, 조회한 학기와 결정 번호를 함께 보낸다', async () => {
    setMswFeatureConsent('MATCH_PROFILE_PROVISION', 'AGREED');
    const { decisionId } = getMswFeatureConsent('MATCH_PROFILE_PROVISION');
    const bodies: unknown[] = [];
    server.events.on('request:start', async ({ request }) => {
      if (request.method === 'PUT') bodies.push(await request.clone().json());
    });
    const { user } = renderSheet();
    const row = await screen.findByRole('group', { name: '추천 프로필 및 설문 답변 제공' });

    await user.click(within(row).getByRole('button', { name: '철회' }));
    expect(within(row).getByRole('alert')).toHaveTextContent('확정 전 매칭이 종료돼요');
    expect(bodies).toEqual([]);
    await user.click(within(row).getByRole('button', { name: '철회하기' }));

    await waitFor(() => expect(getMswFeatureConsent('MATCH_PROFILE_PROVISION').status).toBe('WITHDRAWN'));
    expect(bodies).toEqual([{ action: 'WITHDRAW', documentVersion: '1.0', scopeRef: '2026-2', expectedDecisionId: decisionId }]);
    await waitFor(() => expect(row).not.toBeInTheDocument());
    server.events.removeAllListeners('request:start');
  });

  it('예전에 동의한 항목만 켜진 채로 보이고, 끄면 철회가 서버에 남는다', async () => {
    setMswAiConsent('AGREED');
    const actions: unknown[] = [];
    server.events.on('request:start', async ({ request }) => {
      if (request.method === 'PUT') actions.push(((await request.clone().json()) as { action: unknown }).action);
    });
    const { user } = renderSheet();
    const toggle = await screen.findByRole('switch', { name: LABEL });
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByRole('switch', { name: USAGE_LABEL })).not.toBeInTheDocument();

    await user.click(toggle);

    await waitFor(() => expect(actions).toEqual(['WITHDRAW']));
    expect(await screen.findByText('지금은 따로 설정할 선택 동의가 없어요.')).toBeInTheDocument();
    server.events.removeAllListeners('request:start');
  });

  it('철회를 서버가 거절하면 스위치를 되돌리고 문구를 보인다', async () => {
    setMswUsageAnalyticsConsent('AGREED');
    server.use(
      http.put('*/api/privacy/consents/USAGE_ANALYTICS', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')),
    );
    const { user } = renderSheet();
    const toggle = await screen.findByRole('switch', { name: USAGE_LABEL });
    await waitFor(() => expect(toggle).toBeEnabled());

    await user.click(toggle);

    expect(await screen.findByRole('alert')).toHaveTextContent('설정을 바꾸지 못했어요');
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'true'));
    expect(getMswUsageAnalyticsConsent()).toBe('AGREED');
  });

  it('동의 상태를 읽지 못하면 안내와 다시 시도를 보이고, 다시 읽으면 동의한 항목이 보인다', async () => {
    setMswUsageAnalyticsConsent('AGREED');
    server.use(
      http.get('*/api/privacy/consents/me', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류'), { once: true }),
    );
    const { user } = renderSheet();

    const alerts = await screen.findAllByRole('alert');
    expect(alerts[0]).toHaveTextContent('설정을 불러오지 못했어요');

    await user.click(screen.getAllByRole('button', { name: '다시 시도' })[0]!);

    const toggle = await screen.findByRole('switch', { name: USAGE_LABEL });
    await waitFor(() => expect(toggle).toBeEnabled());
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('보기를 누르면 동의서 본문을 펼친다', async () => {
    setMswUsageAnalyticsConsent('AGREED');
    const { user } = renderSheet();
    const view = await screen.findByRole('button', { name: '보기' });

    await user.click(view);

    const doc = document.getElementById(view.getAttribute('aria-controls') ?? '');
    expect(doc).not.toBeNull();
    expect(within(doc!).getByText(/화면 방문 기록/)).toBeInTheDocument();
  });
});
