import { describe, expect, it } from 'vitest';

import { isNicknameReady, NICKNAME_MESSAGES, normalizeNickname, validateNickname } from './nicknameSchema';

describe('닉네임 규칙(2~10자, 앞뒤 공백 제외)', () => {
  it.each<[string, string, string | null, boolean]>([
    ['빈 값은 안내 없이 버튼만 끔', '', null, false],
    ['공백뿐이면 빈 값', '   ', null, false],
    ['1자', '이', NICKNAME_MESSAGES.tooShort, false],
    ['2자', '이룸', null, true],
    ['10자', '가나다라마바사아자차', null, true],
    ['11자', '가나다라마바사아자차카', NICKNAME_MESSAGES.tooLong, false],
    ['앞뒤 공백은 세지 않음', '  이룸  ', null, true],
    ['가운데 공백은 셈', '이 룸', null, true],
  ])('%s', (_name, value, message, ready) => {
    expect(validateNickname(value)).toBe(message);
    expect(isNicknameReady(value)).toBe(ready);
  });

  it('보낼 때는 앞뒤 공백을 지운다', () => {
    expect(normalizeNickname('  이룸이 ')).toBe('이룸이');
  });
});
