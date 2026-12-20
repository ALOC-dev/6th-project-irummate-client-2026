import { BottomSheet, Button } from '@shared/ui';

interface SkipCertificationSheetProps {
  open: boolean;
  onClose(): void;
  onSkip(): void;
}

// 인증을 건너뛰기 전 안내. 매칭에는 인증이 필요하고, 나중에 매칭 탭에서 할 수 있음을 알린다.
export function SkipCertificationSheet({ open, onClose, onSkip }: SkipCertificationSheetProps) {
  return (
    <BottomSheet
      open={open}
      title="인증은 나중에 할까요?"
      onClose={onClose}
      footer={
        // 나란히 두면 좁은 화면에서 글자가 두 줄로 꺾여 위아래로 둔다.
        <div className="flex flex-col gap-2">
          <Button size="lg" fullWidth onClick={onClose}>
            지금 인증하기
          </Button>
          <Button size="lg" variant="secondary" fullWidth onClick={onSkip}>
            나중에 인증하기
          </Button>
        </div>
      }
    >
      <p className="m-0 break-keep text-body-sm leading-[21px] text-fg-body">
        매칭을 이용하려면 기숙사 인증이 필요해요. 매칭 탭에서 원할 때 인증할 수 있어요.
      </p>
    </BottomSheet>
  );
}
