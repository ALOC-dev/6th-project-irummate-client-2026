import { describe, expect, it } from 'vitest';

import { readAiConsentAgreed, toAiConsentAction } from './aiConsent';

const response = (status: string) => ({
  consents: [
    { type: 'PROFILE_COLLECTION', status: 'AGREED' },
    { type: 'AI_CERT_TRAINING', status },
  ],
});

describe('readAiConsentAgreed', () => {
  it.each([
    ['AGREED', true],
    ['DECLINED', false],
    ['WITHDRAWN', false],
    ['NOT_DECIDED', false],
    ['???', false],
  ])('%s → %s', (status, expected) => {
    expect(readAiConsentAgreed(response(status))).toBe(expected);
  });

  it.each([null, undefined, {}, { consents: null }, { consents: [{ type: 'PROFILE_COLLECTION', status: 'AGREED' }] }])(
    '항목이 없거나 모양이 다르면 꺼짐(%o)',
    (raw) => {
      expect(readAiConsentAgreed(raw)).toBe(false);
    },
  );
});

describe('toAiConsentAction', () => {
  it('켜면 AGREE, 끄면 WITHDRAW', () => {
    expect(toAiConsentAction(true)).toBe('AGREE');
    expect(toAiConsentAction(false)).toBe('WITHDRAW');
  });
});
