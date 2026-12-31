// 기본 정보 입력칸의 글자 정리. 입력할 때마다 부르는 순수 함수다(v1.6 기본 정보 화면 규칙).
export const NAME_MAX_LENGTH = 20;
export const AGE_MAX_DIGITS = 2;
export const STUDENT_ID_LENGTH = 10;
const PHONE_MAX_DIGITS = 11;

function digitsOnly(value: string, maxDigits: number): string {
  return value.replace(/\D/g, '').slice(0, maxDigits);
}

export function formatName(value: string): string {
  return value.slice(0, NAME_MAX_LENGTH);
}

export function formatAge(value: string): string {
  return digitsOnly(value, AGE_MAX_DIGITS);
}

export function formatStudentId(value: string): string {
  return digitsOnly(value, STUDENT_ID_LENGTH);
}

// 숫자만 남기고 하이픈을 넣는다: 010 → 010-1234 → 010-1234-5678
export function formatPhoneNumber(value: string): string {
  const digits = digitsOnly(value, PHONE_MAX_DIGITS);
  if (digits.length <= 3) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}
