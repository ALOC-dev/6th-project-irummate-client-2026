import { BottomSheet, Button } from '@shared/ui';

export interface WithdrawConfirmSheetProps {
  open: boolean;
  isPending: boolean;
  onCancel(): void;
  onConfirm(): void;
}

const DELETED_ITEMS = [
  '기본 정보, 생활 패턴 설문, 기숙사 인증 기록',
  '진행 중인 매칭과 매칭 채팅방',
  '내가 올린 매이트 모집 글',
] as const;

// 회원탈퇴 확인 시트(?confirm=withdraw). MY와 가입 화면이 함께 쓴다. 지워지는 것과 되돌릴 수 없다는 점을 먼저 보여 준다.
export function WithdrawConfirmSheet({ open, isPending, onCancel, onConfirm }: WithdrawConfirmSheetProps) {
  return (
    <BottomSheet
      open={open}
      title="정말 탈퇴할까요?"
      onClose={onCancel}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="lg" fullWidth disabled={isPending} onClick={onCancel}>
            취소
          </Button>
          <Button variant="danger" size="lg" fullWidth loading={isPending} loadingLabel="탈퇴하는 중" onClick={onConfirm}>
            탈퇴하기
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3 text-body-sm text-fg-body">
        <p>탈퇴하면 아래 정보가 모두 삭제되고 되돌릴 수 없어요.</p>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {DELETED_ITEMS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p>같은 계정으로 다시 가입하면 처음부터 새로 시작해요.</p>
      </div>
    </BottomSheet>
  );
}
