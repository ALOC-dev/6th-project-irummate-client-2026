import { ADMIN_BAN_REASON_MAX_LENGTH } from '../api/adminUserApi';
import { banReasonError } from '../model/adminUserDisplay';
import { ReasonSheet } from './ReasonSheet';

export interface BanUserSheetProps {
  open: boolean;
  userName: string;
  isPending: boolean;
  // 서버가 거절한 이유(예: 탈퇴한 계정)
  serverError: string | null;
  onCancel(): void;
  onSubmit(reason: string): void;
}

// AD-03 계정 정지 시트(?sheet=ban). 사유만 받는다: 서버는 정지 기간을 받지 않고, 해제는 관리자가 직접 한다.
export function BanUserSheet({ userName, ...props }: BanUserSheetProps) {
  return (
    <ReasonSheet
      {...props}
      title={`${userName} 계정을 정지할까요?`}
      description="정지하면 이 사용자는 앱을 쓸 수 없어요. 해제할 때까지 계속 정지돼요."
      label="정지 사유"
      placeholder="관리 기록으로 남아요"
      maxLength={ADMIN_BAN_REASON_MAX_LENGTH}
      confirmLabel="정지하기"
      loadingLabel="정지하는 중"
      validate={banReasonError}
    />
  );
}
