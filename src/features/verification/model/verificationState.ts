// 서버 인증 상태. 백엔드 CertificationStatus에 "요청 없음(NONE)"을 더한 값이다.
// auth feature에도 같은 이름이 있지만 feature끼리 import하지 않으므로 여기서 따로 둔다.
export type ProofStatus = 'NONE' | 'PENDING' | 'REJECTED' | 'APPROVED' | 'EXPIRED';

export type ProofAction = 'submit' | 'resubmit' | 'wait' | 'done';

export interface VerificationView {
  action: ProofAction;
  // 주 버튼 문구
  buttonLabel: string;
  // 사진 영역을 열어 두는가(제출·재제출일 때만)
  canUpload: boolean;
  // 반려 사유를 업로드 영역 위에 보이는가
  showRejection: boolean;
}

const VIEWS: Record<ProofStatus, VerificationView> = {
  NONE: { action: 'submit', buttonLabel: '인증 요청 보내기', canUpload: true, showRejection: false },
  EXPIRED: { action: 'submit', buttonLabel: '인증 요청 보내기', canUpload: true, showRejection: false },
  REJECTED: { action: 'resubmit', buttonLabel: '다시 인증 요청하기', canUpload: true, showRejection: true },
  PENDING: { action: 'wait', buttonLabel: '인증 확인', canUpload: false, showRejection: false },
  APPROVED: { action: 'done', buttonLabel: '인증 확인', canUpload: false, showRejection: false },
};

export const DEFAULT_REJECTION_MESSAGE = '인증이 반려됐어요. 사진을 확인하고 다시 요청해 주세요.';

export function toVerificationView(status: ProofStatus): VerificationView {
  return VIEWS[status];
}

// 서버 값(문자열)을 좁힌다. 모르는 값은 요청 없음으로 본다.
export function readProofStatus(value: unknown): ProofStatus {
  return value === 'PENDING' || value === 'REJECTED' || value === 'APPROVED' || value === 'EXPIRED' ? value : 'NONE';
}

export function rejectionMessage(adminComment: string | null | undefined): string {
  const text = adminComment?.trim();
  return text ? text : DEFAULT_REJECTION_MESSAGE;
}
