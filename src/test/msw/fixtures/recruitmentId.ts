/** 가짜 모집 글의 공개 ID. 서버처럼 UUID 글자이고, 번호가 클수록 뒤에 정렬된다. */
export function mockRecruitmentId(number: number): string {
  return `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}
