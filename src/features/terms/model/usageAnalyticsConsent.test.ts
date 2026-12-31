import { describe, expect, it } from 'vitest';

import { readUsageAnalyticsAgreed } from './usageAnalyticsConsent';

const view = (overrides: Record<string, unknown>) => ({
  consents: [
    { type: 'AI_CERT_TRAINING', status: 'AGREED', documentVersion: '1.0', currentDocumentVersion: '1.0' },
    { type: 'USAGE_ANALYTICS', status: 'AGREED', documentVersion: '1.0', currentDocumentVersion: '1.0', ...overrides },
  ],
});

describe('readUsageAnalyticsAgreed', () => {
  it('현재 버전으로 동의했을 때만 켜짐', () => {
    expect(readUsageAnalyticsAgreed(view({}))).toBe(true);
  });

  it.each([
    ['고르지 않음', { status: 'NOT_DECIDED', documentVersion: null }],
    ['철회', { status: 'WITHDRAWN' }],
    ['모르는 상태', { status: 'PAUSED' }],
    ['예전 버전에 동의', { documentVersion: '0.9' }],
    ['버전 없음', { documentVersion: null }],
  ])('%s → 꺼짐', (_name, overrides) => {
    expect(readUsageAnalyticsAgreed(view(overrides))).toBe(false);
  });

  it.each([null, undefined, 'x', {}, { consents: 'x' }, { consents: [] }])('응답 모양이 다르면 꺼짐(%s)', (raw) => {
    expect(readUsageAnalyticsAgreed(raw)).toBe(false);
  });
});
