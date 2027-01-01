import { PolicyDocument, PUBLIC_POLICIES } from '@features/terms';
import { BottomSheet, Button } from '@shared/ui';

import { useQueryOverlay } from '../useQueryOverlay';
import { useScrollToAnchor } from '../useScrollToAnchor';

export interface WithdrawConfirmSheetProps {
  open: boolean;
  isPending: boolean;
  onCancel(): void;
  onConfirm(): void;
}

// 회원탈퇴 확인 시트(?confirm=withdraw). MY와 가입 화면이 함께 쓴다. 문구는 동의안 C의 부속 화면 원문이다.
// 삭제 범위는 처리방침 제5항을 시트(&policy=)로 연다. 화면을 옮기지 않아 가입 화면에 입력하던 값이 남고, 닫으면 확인 시트로 돌아온다.
export function WithdrawConfirmSheet({ open, isPending, onCancel, onConfirm }: WithdrawConfirmSheetProps) {
  const policy = useQueryOverlay('policy');
  const showsPolicy = policy.value !== null;
  return (
    <>
      <BottomSheet
        open={open && !showsPolicy}
        title="회원탈퇴를 신청할까요?"
        onClose={onCancel}
        footer={
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" size="lg" fullWidth disabled={isPending} onClick={onCancel}>
              취소
            </Button>
            <Button variant="danger" size="lg" fullWidth loading={isPending} loadingLabel="탈퇴하는 중" onClick={onConfirm}>
              회원탈퇴
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-2 break-keep text-body-sm leading-normal text-fg-body">
          <p>기존 계정은 복구할 수 없어요. 기본정보와 설문, 인증 신청 기록은 삭제돼요.</p>
          <p>작성한 채팅 본문은 탈퇴 안내로 바뀌고 모집글은 숨겨져요.</p>
          <p>참여 이력, 확정 매칭 이력, 신고 처리 기록 등 일부 정보는 탈퇴 후에도 남을 수 있어요.</p>
          <p>탈퇴 후 다시 이용하려면 새로 가입해 주세요.</p>
          <button
            type="button"
            disabled={isPending}
            className="mt-1 self-start rounded-control font-semibold text-fg-link underline focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
            onClick={() => policy.open('delete-account')}
          >
            삭제 범위와 보유 기간 보기
          </button>
        </div>
      </BottomSheet>
      <BottomSheet open={open && showsPolicy} title={PUBLIC_POLICIES.privacy.title} onClose={policy.close}>
        <DeleteAccountPolicy />
      </BottomSheet>
    </>
  );
}

function DeleteAccountPolicy() {
  useScrollToAnchor('delete-account');
  return <PolicyDocument doc={PUBLIC_POLICIES.privacy} />;
}
