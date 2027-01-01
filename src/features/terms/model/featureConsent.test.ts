import { describe, expect, it } from 'vitest';

import { findContactContext, readContactContexts, semesterLabel } from './contactConsent';
import { readFeatureConsent } from './featureConsent';

const view = (over: object) => ({
  consents: [{ type: 'SURVEY_COLLECTION', status: 'AGREED', documentVersion: '1.0', currentDocumentVersion: '1.0', scopeRef: '2026-2', decisionId: 7, ...over }],
});

describe('readFeatureConsent', () => {
  it.each([
    ['현재 버전 동의', view({}), { agreed: true, withdrawable: true, scopeRef: '2026-2', decisionId: 7 }],
    ['예전 버전 동의: 다시 받아야 하지만 철회는 됨', view({ currentDocumentVersion: '1.1' }), { agreed: false, withdrawable: true, scopeRef: '2026-2', decisionId: 7 }],
    ['철회', view({ status: 'WITHDRAWN' }), { agreed: false, withdrawable: false, scopeRef: '2026-2', decisionId: 7 }],
    ['처음(결정 번호 없음)', view({ status: 'NOT_DECIDED', documentVersion: null, decisionId: null }), { agreed: false, withdrawable: false, scopeRef: '2026-2', decisionId: null }],
    ['모르는 응답', null, { agreed: false, withdrawable: false, scopeRef: null, decisionId: null }],
  ])('%s', (_name, raw, expected) => {
    expect(readFeatureConsent(raw, 'SURVEY_COLLECTION')).toEqual(expected);
  });
});

describe('연락처 제공 동의', () => {
  const raw = {
    contactContexts: [
      { pairRef: 'a', revision: 1, semester: '2026-2', partnerId: null, status: 'AGREED', decisionId: 3, available: false, canAgree: false },
      { pairRef: 'b', revision: 2, semester: '2026-2', partnerId: 'mate', status: 'NOT_DECIDED', decisionId: null, available: false, canAgree: true },
      { revision: 0 },
    ],
  };

  it('상대가 같은 확정 건만 고르고, 상대를 비운 확정 건은 고르지 않는다', () => {
    const contexts = readContactContexts(raw);
    expect(contexts.map((item) => item.pairRef)).toEqual(['a', 'b']);
    expect(findContactContext(contexts, 'mate')?.pairRef).toBe('b');
    expect(findContactContext(contexts, 'other')).toBeNull();
  });

  it('학기를 읽기 쉽게 바꾼다', () => {
    expect(semesterLabel('2026-2')).toBe('2026년 2학기');
    expect(semesterLabel('겨울')).toBe('겨울');
  });
});
