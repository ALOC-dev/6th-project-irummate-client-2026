import { beforeEach, describe, expect, it } from 'vitest';

import { apiClient, registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { getMswFaqConsent, resetChatMock } from '@test/msw/handlers/chat';

import { agreeFaqConsent } from './chatApi';

beforeEach(() => {
  resetChatMock();
  registerAuthHandlers({
    getAccessToken: () => mswAccessToken,
    setAccessToken: () => {},
    clearAccessToken: () => {},
    onAuthExpired: () => {},
    onTokenRefreshed: () => {},
  });
});

describe('agreeFaqConsent', () => {
  it('철회한 뒤에도 마지막 결정 번호를 보내 다시 동의할 수 있다', async () => {
    await agreeFaqConsent();
    await apiClient.put('/api/privacy/consents/FAQ_OPENAI_TRANSFER', { action: 'WITHDRAW', documentVersion: '1.0' });
    expect(getMswFaqConsent()).toBe(false);

    await agreeFaqConsent();
    expect(getMswFaqConsent()).toBe(true);
  });
});
