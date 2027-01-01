import { afterEach, describe, expect, it } from 'vitest';

import { clearUserInputStorage, USER_INPUT_STORAGE_PREFIXES } from './deviceStorage';

afterEach(() => {
  window.localStorage.clear();
});

describe('clearUserInputStorage', () => {
  it('입력 내용이 남는 키는 모든 사용자 것을 지우고, 다른 값은 그대로 둔다', () => {
    window.localStorage.setItem(`${USER_INPUT_STORAGE_PREFIXES.surveyDraft}user-a`, '{"survey":{}}');
    window.localStorage.setItem(`${USER_INPUT_STORAGE_PREFIXES.surveyDraft}user-b`, '{"survey":{}}');
    window.localStorage.setItem(`${USER_INPUT_STORAGE_PREFIXES.botHistory}user-a`, '[]');
    window.localStorage.setItem('irummate.introCompleted.user-a', 'true');
    clearUserInputStorage();
    expect(window.localStorage.getItem(`${USER_INPUT_STORAGE_PREFIXES.surveyDraft}user-a`)).toBeNull();
    expect(window.localStorage.getItem(`${USER_INPUT_STORAGE_PREFIXES.surveyDraft}user-b`)).toBeNull();
    expect(window.localStorage.getItem(`${USER_INPUT_STORAGE_PREFIXES.botHistory}user-a`)).toBeNull();
    expect(window.localStorage.getItem('irummate.introCompleted.user-a')).toBe('true');
  });
});
