// 닉네임 입력 규칙. 서버는 공백만 막아서, 글자 종류·길이 규칙은 프론트가 먼저 정한다(서버 기준이 정해지면 같은 값으로 맞춘다).
// 한글·영문·숫자만, 앞뒤 공백을 지운 2~10자. 길이는 임시 값이다.
export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 10;

export const NICKNAME_MESSAGES = {
  hint: `한글, 영문, 숫자로 ${NICKNAME_MIN}~${NICKNAME_MAX}자`,
  composing: '입력 중…',
  invalidChars: '특수문자와 띄어쓰기는 쓸 수 없어요',
  tooShort: `${NICKNAME_MIN}자 이상 입력해 주세요`,
  tooLong: `${NICKNAME_MAX}자까지 입력할 수 있어요`,
  available: '사용할 수 있는 이름이에요',
  duplicate: '이미 쓰고 있는 닉네임이에요',
  invalid: '쓸 수 없는 닉네임이에요',
} as const;

// idle 비어 있음, composing 한글 자모를 조합하는 중, error 규칙에 맞지 않음, ok 보낼 수 있음
export type NicknameState = 'idle' | 'composing' | 'error' | 'ok';

export interface NicknameCheck {
  state: NicknameState;
  message: string;
}

const LETTERS = /^[가-힣a-zA-Z0-9]+$/;
const LETTERS_OR_JAMO = /^[ㄱ-ㅎㅏ-ㅣ가-힣a-zA-Z0-9]+$/;
const JAMO = /[ㄱ-ㅎㅏ-ㅣ]/;

// 보낼 값(앞뒤 공백 제거)
export function normalizeNickname(value: string): string {
  return value.trim();
}

/** 입력칸 아래 문구와 상태. 조합 중인 자모(ㅇ, 이ㄹ)는 오류로 보지 않고 버튼만 꺼 둔다. */
export function checkNickname(value: string): NicknameCheck {
  const nickname = normalizeNickname(value);
  if (nickname.length === 0) return { state: 'idle', message: NICKNAME_MESSAGES.hint };
  if (!LETTERS_OR_JAMO.test(nickname)) return { state: 'error', message: NICKNAME_MESSAGES.invalidChars };
  if (nickname.length > NICKNAME_MAX) return { state: 'error', message: NICKNAME_MESSAGES.tooLong };
  if (JAMO.test(nickname) || !LETTERS.test(nickname)) return { state: 'composing', message: NICKNAME_MESSAGES.composing };
  if (nickname.length < NICKNAME_MIN) return { state: 'error', message: NICKNAME_MESSAGES.tooShort };
  return { state: 'ok', message: NICKNAME_MESSAGES.available };
}

// 오류 문구만(없으면 null)
export function validateNickname(value: string): string | null {
  const check = checkNickname(value);
  return check.state === 'error' ? check.message : null;
}

export function isNicknameReady(value: string): boolean {
  return checkNickname(value).state === 'ok';
}

/** 받침에 맞춘 조사 "로"·"으로". 마지막 글자가 한글이 아니면 "(으)로". */
export function roParticle(word: string): string {
  const code = word.at(-1)?.charCodeAt(0);
  if (code === undefined || code < 0xac00 || code > 0xd7a3) return '(으)로';
  const final = (code - 0xac00) % 28;
  // 받침이 없거나 ㄹ 받침이면 "로"
  return final === 0 || final === 8 ? '로' : '으로';
}
