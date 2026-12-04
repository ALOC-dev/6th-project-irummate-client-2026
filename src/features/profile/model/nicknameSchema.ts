// 닉네임 입력 규칙. 서버는 공백만 막아서, 길이 규칙은 프론트가 먼저 정한다(서버 기준이 정해지면 같은 값으로 맞춘다).
// 길이는 앞뒤 공백을 지운 글자 수로 센다. 2~10자는 임시 값이다.
export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 10;

export const NICKNAME_MESSAGES = {
  tooShort: `${NICKNAME_MIN}자 이상 입력해 주세요`,
  tooLong: `${NICKNAME_MAX}자까지 입력할 수 있어요`,
  duplicate: '이미 쓰고 있는 닉네임이에요',
  invalid: '쓸 수 없는 닉네임이에요',
} as const;

// 보낼 값(앞뒤 공백 제거)
export function normalizeNickname(value: string): string {
  return value.trim();
}

// 입력 중 안내. 비어 있으면 아직 안내하지 않는다(버튼만 꺼 둔다).
export function validateNickname(value: string): string | null {
  const nickname = normalizeNickname(value);
  if (nickname.length === 0) return null;
  if (nickname.length < NICKNAME_MIN) return NICKNAME_MESSAGES.tooShort;
  if (nickname.length > NICKNAME_MAX) return NICKNAME_MESSAGES.tooLong;
  return null;
}

export function isNicknameReady(value: string): boolean {
  const nickname = normalizeNickname(value);
  return nickname.length >= NICKNAME_MIN && nickname.length <= NICKNAME_MAX;
}
