import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { http } from 'msw';
import type { ReactNode } from 'react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

import { registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { fail } from '@test/msw/handlers/envelope';
import { setMswFeatureConsent } from '@test/msw/handlers/featureConsents';
import { MSW_UPLOAD_URL } from '@test/msw/handlers/verification';
import { getSessionScenario, setSessionScenario, type SessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';

import { PROOF_FILE_MESSAGES } from '../model/proofFile';
import { AFTER_REQUEST_MESSAGE, useSubmitProof } from './useSubmitProof';

const png = new File(['x'], 'room.png', { type: 'image/png' });

// 로그인된 상태 흉내: 통신 계층이 MSW 접근 토큰을 붙이게 한다(auth feature 없이).
function setup(scenario: SessionScenario) {
  registerAuthHandlers({
    getAccessToken: () => mswAccessToken,
    setAccessToken: () => {},
    clearAccessToken: () => {},
    onAuthExpired: () => {},
    onTokenRefreshed: () => {},
  });
  setSessionScenario(scenario);
  const requests: string[] = [];
  server.events.on('request:start', ({ request }) => {
    requests.push(`${request.method} ${new URL(request.url).pathname}`);
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const onSubmitted = vi.fn(() => Promise.resolve());
  const view = renderHook(() => useSubmitProof({ onSubmitted }), { wrapper });
  return { ...view, onSubmitted, requests };
}

afterEach(() => {
  server.events.removeAllListeners('request:start');
});

describe('useSubmitProof', () => {
  // 화면이 동의를 먼저 받고 이 훅을 부른다.
  beforeEach(() => setMswFeatureConsent('CERTIFICATION_COLLECTION', 'AGREED'));

  it('발급 → 업로드 → 요청 순서로 보내고 onSubmitted를 부른다', async () => {
    const { result, onSubmitted, requests } = setup({ session: 'onboarding', stage: 'certification' });

    await act(() => result.current.submit(png));

    expect(requests).toEqual([
      'POST /api/certifications/presigned-url',
      'PUT /certifications/upload',
      'POST /api/certifications',
    ]);
    expect(onSubmitted).toHaveBeenCalledTimes(1);
    expect(result.current.errorMessage).toBeNull();
    // 가입 중이면 다음은 닉네임 단계다(서버에는 심사 중으로 기록됨).
    expect(getSessionScenario()).toEqual({ session: 'onboarding', stage: 'nickname' });
  });

  it('주소 발급 요청에 올릴 파일의 바이트 크기(fileSize)를 담는다', async () => {
    const { result } = setup({ session: 'onboarding', stage: 'certification' });
    const photo = new File(['12345'], 'room.png', { type: 'image/png' });
    const bodies: unknown[] = [];
    server.events.on('request:start', ({ request }) => {
      if (new URL(request.url).pathname === '/api/certifications/presigned-url') {
        void request.clone().json().then((body: unknown) => bodies.push(body));
      }
    });

    await act(() => result.current.submit(photo));

    expect(bodies).toEqual([{ fileName: 'room.png', contentType: 'image/png', fileSize: 5 }]);
    expect(result.current.errorMessage).toBeNull();
  });

  it('허용되지 않는 사진은 통신 없이 문구를 보인다', async () => {
    const { result, onSubmitted, requests } = setup({ session: 'onboarding', stage: 'certification' });

    await act(() => result.current.submit(new File(['x'], 'a.gif', { type: 'image/gif' })));

    expect(requests).toHaveLength(0);
    expect(result.current.errorMessage).toBe(PROOF_FILE_MESSAGES.format);
    expect(onSubmitted).not.toHaveBeenCalled();
  });

  it('이미 요청이 있는 사용자(409)는 오류 없이 onSubmitted를 부른다', async () => {
    const { result, onSubmitted } = setup({ session: 'pending' });

    await act(() => result.current.submit(png));

    expect(result.current.errorMessage).toBeNull();
    expect(onSubmitted).toHaveBeenCalledTimes(1);
  });

  it('주소 발급이 5분 5회 제한(429)에 걸리면 안내 문구를 보인다', async () => {
    const { result, onSubmitted } = setup({ session: 'onboarding', stage: 'certification' });
    server.use(
      http.post('*/api/certifications/presigned-url', () =>
        fail(429, 'CERTIFICATION_UPLOAD_LIMIT_EXCEEDED', '인증 이미지 업로드 URL은 최근 5분 동안 최대 5회 요청할 수 있습니다.'),
      ),
    );

    await act(() => result.current.submit(png));

    expect(result.current.errorMessage).toContain('잠시 후');
    expect(onSubmitted).not.toHaveBeenCalled();
  });

  it('업로드가 실패하면 인증 요청을 보내지 않고 다시 시도할 수 있다', async () => {
    const { result, onSubmitted, requests } = setup({ session: 'onboarding', stage: 'certification' });
    server.use(http.put(MSW_UPLOAD_URL, () => new Response(null, { status: 403 }), { once: true }));

    await act(() => result.current.submit(png));
    expect(requests).not.toContain('POST /api/certifications');
    expect(result.current.errorMessage).not.toBeNull();
    expect(result.current.isSubmitting).toBe(false);

    await act(() => result.current.submit(png));
    expect(requests).toContain('POST /api/certifications');
    expect(onSubmitted).toHaveBeenCalledTimes(1);
  });

  it('요청 뒤처리(onSubmitted)가 실패해도 거부하지 않고 안내하며, 다시 누르면 뒤처리만 다시 한다', async () => {
    const { result, onSubmitted, requests } = setup({ session: 'onboarding', stage: 'certification' });
    onSubmitted.mockRejectedValueOnce(new Error('세션 재확인 실패'));

    await act(() => result.current.submit(png));
    expect(result.current.errorMessage).toBe(AFTER_REQUEST_MESSAGE);
    expect(result.current.isSubmitting).toBe(false);
    const sentBefore = requests.length;

    await act(() => result.current.submit(png));
    expect(requests).toHaveLength(sentBefore);
    expect(onSubmitted).toHaveBeenCalledTimes(2);
    expect(result.current.errorMessage).toBeNull();
  });
});
