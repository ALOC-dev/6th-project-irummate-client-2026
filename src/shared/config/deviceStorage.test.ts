import { afterEach, describe, expect, it } from 'vitest';

import { clearExpiredBasicInfoDrafts, clearUserInputStorage, USER_INPUT_STORAGE_PREFIXES } from './deviceStorage';

afterEach(() => {
  window.localStorage.clear();
});

describe('clearUserInputStorage', () => {
  it('입력 내용이 남는 키는 모든 사용자 것을 지우고, 다른 값은 그대로 둔다', () => {
    window.localStorage.setItem(`${USER_INPUT_STORAGE_PREFIXES.surveyDraft}user-a`, '{"survey":{}}');
    window.localStorage.setItem(`${USER_INPUT_STORAGE_PREFIXES.surveyDraft}user-b`, '{"survey":{}}');
    window.localStorage.setItem(`${USER_INPUT_STORAGE_PREFIXES.botHistory}user-a`, '[]');
    window.localStorage.setItem(`${USER_INPUT_STORAGE_PREFIXES.basicInfoDraft}user-a`, '{"expiresAt":9999999999999}');
    window.localStorage.setItem('irummate.introCompleted.user-a', 'true');
    clearUserInputStorage();
    expect(window.localStorage.getItem(`${USER_INPUT_STORAGE_PREFIXES.basicInfoDraft}user-a`)).toBeNull();
    expect(window.localStorage.getItem(`${USER_INPUT_STORAGE_PREFIXES.surveyDraft}user-a`)).toBeNull();
    expect(window.localStorage.getItem(`${USER_INPUT_STORAGE_PREFIXES.surveyDraft}user-b`)).toBeNull();
    expect(window.localStorage.getItem(`${USER_INPUT_STORAGE_PREFIXES.botHistory}user-a`)).toBeNull();
    expect(window.localStorage.getItem('irummate.introCompleted.user-a')).toBe('true');
  });
});

describe('clearExpiredBasicInfoDrafts', () => {
  const NOW = 1_000_000;
  const key = (userId: string) => `${USER_INPUT_STORAGE_PREFIXES.basicInfoDraft}${userId}`;

  it.each([
    ['기한 전', JSON.stringify({ expiresAt: NOW + 1 }), true],
    ['기한이 됨', JSON.stringify({ expiresAt: NOW }), false],
    ['기한이 지남', JSON.stringify({ expiresAt: NOW - 1 }), false],
    ['지울 시각이 없음', JSON.stringify({ form: {} }), false],
    ['지울 시각이 숫자가 아님', JSON.stringify({ expiresAt: 'later' }), false],
    ['JSON이 깨짐', '{', false],
  ])('%s', (_, text, kept) => {
    window.localStorage.setItem(key('user-a'), text);
    clearExpiredBasicInfoDrafts(NOW);
    expect(window.localStorage.getItem(key('user-a')) !== null).toBe(kept);
  });

  it('모든 사용자의 값을 보고, 다른 키는 건드리지 않는다', () => {
    window.localStorage.setItem(key('user-a'), JSON.stringify({ expiresAt: NOW - 1 }));
    window.localStorage.setItem(key('user-b'), JSON.stringify({ expiresAt: NOW - 1 }));
    window.localStorage.setItem(`${USER_INPUT_STORAGE_PREFIXES.surveyDraft}user-a`, '{"survey":{}}');
    clearExpiredBasicInfoDrafts(NOW);
    expect(window.localStorage.getItem(key('user-a'))).toBeNull();
    expect(window.localStorage.getItem(key('user-b'))).toBeNull();
    expect(window.localStorage.getItem(`${USER_INPUT_STORAGE_PREFIXES.surveyDraft}user-a`)).not.toBeNull();
  });
});
