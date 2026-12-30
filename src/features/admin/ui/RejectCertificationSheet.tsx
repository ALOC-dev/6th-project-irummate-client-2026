import { ADMIN_REJECT_COMMENT_MAX_LENGTH } from '../api/adminCertificationApi';
import { rejectCommentError } from '../model/adminCertificationDisplay';
import { ReasonSheet } from './ReasonSheet';

export interface RejectCertificationSheetProps {
  open: boolean;
  userName: string;
  isPending: boolean;
  serverError: string | null;
  onCancel(): void;
  onSubmit(comment: string): void;
}

// AD-04 인증 반려 시트(?sheet=reject). 반려 사유는 사용자에게 그대로 보인다.
export function RejectCertificationSheet({ userName, ...props }: RejectCertificationSheetProps) {
  return (
    <ReasonSheet
      {...props}
      title={`${userName} 인증을 반려할까요?`}
      description="반려 사유는 사용자에게 그대로 보여요."
      label="반려 사유"
      placeholder="예: 사진에서 호실 번호가 보이지 않아요"
      maxLength={ADMIN_REJECT_COMMENT_MAX_LENGTH}
      confirmLabel="반려하기"
      loadingLabel="반려하는 중"
      validate={rejectCommentError}
    />
  );
}
