import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http } from 'msw';
import type { ReactNode } from 'react';
import { expect, it } from 'vitest';

import { registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { getMswFeatureConsent, setMswFeatureConsent } from '@test/msw/handlers/featureConsents';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';

import { useContactConsent } from './useFeatureConsents';

it('철회가 저장되면 상태를 다시 읽는 중에도 연락처를 볼 수 없는 상태로 바꾼다', async () => {
  registerAuthHandlers({
    getAccessToken: () => mswAccessToken,
    setAccessToken: () => {},
    clearAccessToken: () => {},
    onAuthExpired: () => {},
    onTokenRefreshed: () => {},
  });
  setSessionScenario({ session: 'certified' });
  setMswFeatureConsent('CONTACT_PROVISION', 'AGREED');
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result } = renderHook(() => useContactConsent('mate-prev-3', true), { wrapper });
  await waitFor(() => expect(result.current.context?.available).toBe(true));
  // 다시 읽기가 끝나지 않는 상황(느린 연결·오프라인)
  server.use(http.get('*/api/privacy/consents/me', () => new Promise<never>(() => {})));

  act(() => result.current.change('WITHDRAW'));

  await waitFor(() => expect(getMswFeatureConsent('CONTACT_PROVISION').status).toBe('WITHDRAWN'));
  await waitFor(() => expect(result.current.context).toMatchObject({ agreed: false, available: false }));
});
