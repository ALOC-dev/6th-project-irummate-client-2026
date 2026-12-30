/** 사용자 번호(서버가 준 암호화 글자)로 프로필 색을 정할 숫자를 만든다. */
export function seedOf(value: string | undefined): number | undefined {
  if (!value) return undefined;
  let hash = 0;
  for (const char of value) hash = (hash * 31 + char.charCodeAt(0)) % 100_000;
  return hash;
}
