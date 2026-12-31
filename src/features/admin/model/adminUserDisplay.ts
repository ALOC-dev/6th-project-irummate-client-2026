// 관리자 사용자 화면(AD-02·03)의 표시 문구와 정지 사유 검사. 서버 값 → 화면 글자 변환은 여기서만 한다.
import { isAppError } from '@shared/api';

import { ADMIN_BAN_REASON_MAX_LENGTH, type AdminUserStatus } from '../api/adminUserApi';

export const ADMIN_USER_STATUS_LABELS: Record<AdminUserStatus, string> = {
  ACTIVE: '이용 중',
  BANNED: '정지',
  WITHDRAWN: '탈퇴',
  UNKNOWN: '알 수 없음',
};

const GENDER_LABELS: Record<string, string> = { MALE: '남성', FEMALE: '여성' };

// 서버가 계산한 이번 학기 기숙사 인증 상태
const CERTIFICATION_LABELS: Record<string, string> = {
  NONE: '인증 안 함',
  PENDING: '심사 중',
  APPROVED: '인증 완료',
  REJECTED: '반려',
  EXPIRED: '만료',
};

// 모르는 값은 서버 글자를 그대로 보여 준다(새 값이 생겨도 빈칸이 되지 않게).
export function genderLabel(gender: string): string {
  return GENDER_LABELS[gender] ?? (gender || '-');
}

export function certificationStatusLabel(status: string): string {
  return CERTIFICATION_LABELS[status] ?? (status || '-');
}

// 서버 시각('2026-11-03T09:05:00', 한국 시간)의 날짜 부분 → '2026.11.03'. 읽을 수 없으면 '-'.
export function formatAdminDate(value: string | null): string {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null;
  return match ? `${match[1]}.${match[2]}.${match[3]}` : '-';
}

// 정지·해제 실패 안내. 서버 규칙: 자기 자신·잘못된 사유 400, 탈퇴한 계정 403, 없는 사용자 404, 정지되지 않은 계정 해제 400.
export function banFailureMessage(error: unknown, action: 'ban' | 'unban'): string {
  const status = isAppError(error) ? error.status : undefined;
  if (status === 404) return '사용자를 찾을 수 없어요';
  if (action === 'ban' && status === 403) return '탈퇴한 계정은 정지할 수 없어요';
  if (action === 'ban' && status === 400) return '정지할 수 없는 계정이에요';
  if (action === 'unban' && status === 400) return '이미 정지가 풀린 계정이에요';
  return action === 'ban' ? '정지하지 못했어요. 잠시 후 다시 시도해 주세요' : '해제하지 못했어요. 잠시 후 다시 시도해 주세요';
}

// 정지 사유 검사. 문제가 없으면 null. 서버도 같은 규칙(필수, 500자)으로 다시 검사한다.
export function banReasonError(reason: string): string | null {
  if (!reason.trim()) return '정지 사유를 적어 주세요';
  if (reason.length > ADMIN_BAN_REASON_MAX_LENGTH) return `정지 사유는 ${ADMIN_BAN_REASON_MAX_LENGTH}자까지 적을 수 있어요`;
  return null;
}
