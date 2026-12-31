import { describe, expect, it } from 'vitest';

import { readRequiredConsentsAgreed } from './requiredConsents';

const base = {
  required: true,
  status: 'AGREED',
  documentVersion: '1.0',
  currentDocumentVersion: '1.0',
  updatedAt: '2026-11-28T00:00:00Z',
};

const terms = { ...base, type: 'TERMS_OF_SERVICE' };
const profile = { ...base, type: 'PROFILE_COLLECTION' };
const ai = { ...base, type: 'AI_CERT_TRAINING', required: false, status: 'DECLINED' };

describe('readRequiredConsentsAgreed', () => {
  it.each<[string, unknown, boolean]>([
    ['필수 2종이 현재 버전으로 AGREED → 동의', { consents: [terms, profile, ai] }, true],
    ['선택 동의(AI)는 거부여도 상관없음 → 동의', { consents: [ai, profile, terms] }, true],
    ['서버 변경 전 가입: 이용약관 기록 없음 → 미동의', { consents: [{ ...terms, status: 'NOT_DECIDED', documentVersion: null }, profile, ai] }, false],
    ['개인정보 수집을 아직 고르지 않음 → 미동의', { consents: [terms, { ...profile, status: 'NOT_DECIDED', documentVersion: null }, ai] }, false],
    ['철회(WITHDRAWN) → 미동의', { consents: [terms, { ...profile, status: 'WITHDRAWN' }, ai] }, false],
    ['이용약관만 예전 버전(문서 개정됨) → 미동의', { consents: [{ ...terms, currentDocumentVersion: '1.1' }, profile, ai] }, false],
    ['새 필수 항목이 생겼고 아직 기록 없음 → 미동의', { consents: [terms, profile, { ...base, type: 'NEW_REQUIRED', status: 'NOT_DECIDED', documentVersion: null }] }, false],
    ['동의 버전이 빠짐 → 미동의', { consents: [{ ...terms, documentVersion: undefined }, profile] }, false],
    ['필수 항목이 없음 → 미동의', { consents: [ai] }, false],
    ['목록이 비어 있음 → 미동의', { consents: [] }, false],
    ['목록이 배열이 아님 → 미동의', { consents: 'AGREED' }, false],
    ['응답 없음 → 미동의', null, false],
    ['객체가 아님 → 미동의', 'ok', false],
  ])('%s', (_name, raw, expected) => {
    expect(readRequiredConsentsAgreed(raw)).toBe(expected);
  });
});
