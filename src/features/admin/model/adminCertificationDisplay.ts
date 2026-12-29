// 관리자 기숙사 인증 화면(AD-04)의 상태 탭·표시 문구·반려 사유 검사·실패 안내. 서버 값 → 화면 글자 변환은 여기서만 한다.
import { isAppError } from '@shared/api';

import {
  ADMIN_CERTIFICATION_ERROR_CODES,
  ADMIN_REJECT_COMMENT_MAX_LENGTH,
  type AdminCertificationStatus,
} from '../api/adminCertificationApi';

export const ADMIN_CERTIFICATION_STATUS_LABELS: Record<AdminCertificationStatus, string> = {
  PENDING: '심사 대기',
  APPROVED: '승인',
  REJECTED: '반려',
  EXPIRED: '만료',
};

// 목록 상태 탭. 첫 탭(심사 대기)이 기본이다.
export const ADMIN_CERTIFICATION_TABS = ['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED'] as const satisfies readonly AdminCertificationStatus[];
export type AdminCertificationTab = (typeof ADMIN_CERTIFICATION_TABS)[number];

// 주소의 ?status= 값 → 탭. 없거나 모르는 값이면 심사 대기.
export function certificationTabFrom(value: string | null): AdminCertificationTab {
  return ADMIN_CERTIFICATION_TABS.find((tab) => tab === value) ?? 'PENDING';
}

// 반려 사유 검사. 문제가 없으면 null. 서버도 같은 규칙(필수, 500자)으로 다시 검사한다. 사용자에게 그대로 보인다.
export function rejectCommentError(comment: string): string | null {
  if (!comment.trim()) return '반려 사유를 적어 주세요';
  if (comment.length > ADMIN_REJECT_COMMENT_MAX_LENGTH) return `반려 사유는 ${ADMIN_REJECT_COMMENT_MAX_LENGTH}자까지 적을 수 있어요`;
  return null;
}

export interface CertificationReviewFailure {
  message: string;
  // 다른 관리자가 먼저 처리해 지금 화면이 낡았다. 시트·확인 창을 닫고 최신 상태를 보여 준다.
  stale: boolean;
}

const STALE_CODES: readonly string[] = [
  ADMIN_CERTIFICATION_ERROR_CODES.updateConflict,
  ADMIN_CERTIFICATION_ERROR_CODES.alreadyProcessed,
];

// 승인·반려 실패 안내. 서버 규칙: 버전 충돌·이미 처리됨·지난 학기 409, 없는 요청 404.
export function certificationReviewFailure(error: unknown, action: 'approve' | 'reject'): CertificationReviewFailure {
  const status = isAppError(error) ? error.status : undefined;
  const code = isAppError(error) ? error.code : undefined;
  if (status === 409 && code && STALE_CODES.includes(code)) {
    return { message: '다른 관리자가 먼저 처리한 요청이에요. 최신 상태를 불러왔어요', stale: true };
  }
  if (status === 409 && code === ADMIN_CERTIFICATION_ERROR_CODES.semesterMismatch) {
    return { message: '지난 학기 요청은 승인할 수 없어요. 반려해 주세요', stale: false };
  }
  if (status === 404) return { message: '인증 요청을 찾을 수 없어요', stale: true };
  return {
    message: action === 'approve' ? '승인하지 못했어요. 잠시 후 다시 시도해 주세요' : '반려하지 못했어요. 잠시 후 다시 시도해 주세요',
    stale: false,
  };
}
