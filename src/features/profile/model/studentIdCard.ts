// MY 학생증 카드에 보일 글자. 학번 앞 4자리(입학 연도)의 뒤 2자리를 "OO학번"으로 쓴다(v1.6).
// 예: 2026920000 → "26학번"
export function admissionYearLabel(studentId: string): string | null {
  return /^\d{4}/.test(studentId) ? `${studentId.slice(2, 4)}학번` : null;
}

// 학과와 "26학번". 빠진 값은 null이다. 화면은 점 대신 색으로 둘을 나눈다.
export function studentMetaLabel(
  department: string,
  studentId: string,
): { department: string | null; admissionYear: string | null } {
  return { department: department.trim() || null, admissionYear: admissionYearLabel(studentId) };
}
