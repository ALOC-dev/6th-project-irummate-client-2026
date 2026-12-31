import { describe, expect, it } from 'vitest';

import { checkNickname, isNicknameReady, NICKNAME_MESSAGES, normalizeNickname, validateNickname, roParticle } from './nicknameSchema';

describe('닉네임 규칙(한글·영문·숫자 2~10자, 앞뒤 공백 제외)', () => {
  it.each<[string, string, string, boolean]>([
    ['빈 값은 안내만 하고 버튼을 끔', '', 'idle', false],
    ['공백뿐이면 빈 값', '   ', 'idle', false],
    ['1자', '이', 'error', false],
    ['2자', '이룸', 'ok', true],
    ['영문·숫자', 'irum26', 'ok', true],
    ['10자', '가나다라마바사아자차', 'ok', true],
    ['11자', '가나다라마바사아자차카', 'error', false],
    ['앞뒤 공백은 세지 않음', '  이룸  ', 'ok', true],
    ['가운데 공백은 안 됨', '이 룸', 'error', false],
    ['특수문자는 안 됨', '이룸!', 'error', false],
    ['조합 중인 자모는 오류가 아님', '이ㄹ', 'composing', false],
    ['자모와 특수문자가 섞이면 오류', 'ㅇ!', 'error', false],
  ])('%s', (_name, value, state, ready) => {
    expect(checkNickname(value).state).toBe(state);
    expect(isNicknameReady(value)).toBe(ready);
  });

  it('문구: 오류만 validateNickname이 돌려준다', () => {
    expect(validateNickname('이')).toBe(NICKNAME_MESSAGES.tooShort);
    expect(validateNickname('이 룸')).toBe(NICKNAME_MESSAGES.invalidChars);
    expect(validateNickname('이룸')).toBeNull();
    expect(checkNickname('이룸').message).toBe(NICKNAME_MESSAGES.available);
  });

  it('보낼 때는 앞뒤 공백을 지운다', () => {
    expect(normalizeNickname('  이룸이 ')).toBe('이룸이');
  });

  it.each([
    ['이룸', '으로'],
    ['이루', '로'],
    ['하늘', '로'],
    ['irum', '(으)로'],
  ])('조사: %s → %s', (word, expected) => {
    expect(roParticle(word)).toBe(expected);
  });
});
