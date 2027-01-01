import { BottomSheet, Button } from '@shared/ui';

import { useDevicePushOptIn } from '../hooks/usePushNotifications';

export interface PushOptInSheetProps {
  // 가입을 마친 회원이 홈에 있을 때. 처리방침을 보러 가면 닫히고, 홈에 돌아오면 다시 보인다.
  active: boolean;
  onOpenTransferNotice(): void;
}

// 가입을 마친 뒤 한 번 보이는 기기 알림 안내(이슈 #163). 앱에서만, 아직 고르지 않았을 때만 나온다.
// 문구는 동의안 K 원문이다. 받기를 골라야 OS 권한을 묻고 Firebase에서 토큰을 받는다. 닫기(×·바깥 누르기)는 나중에와 같다.
export function PushOptInSheet({ active, onOpenTransferNotice }: PushOptInSheetProps) {
  const optIn = useDevicePushOptIn();
  return (
    <BottomSheet
      open={active && optIn.supported && (optIn.value === null)}
      title="이 기기에서 푸시 알림을 받을까요?"
      onClose={optIn.later}
      footer={(
        <div className="flex flex-col gap-2">
          <Button size="lg" fullWidth onClick={() => void optIn.enable()}>알림 받기</Button>
          <Button size="lg" variant="ghost" fullWidth onClick={optIn.later}>나중에</Button>
        </div>
      )}
    >
      <div className="flex flex-col gap-3 break-keep text-body-sm leading-normal text-fg-body">
        <p className="m-0">
          새 채팅, 매칭, 기숙사 인증 결과, 모집 소식과 공지를 알려드려요.
          <br />
          알림을 전달하려면 기기 식별정보와 알림 내용을 국외의 Google FCM에 보내요. iPhone에서는 Apple APNs도 거쳐요.
        </p>
        <p className="m-0 text-fg-muted">신청하지 않아도 앱을 이용할 수 있어요. MY → 알림 설정에서 이 기기의 등록을 해제할 수 있어요.</p>
        <button
          type="button"
          className="self-start rounded-control font-semibold text-fg-link underline focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
          onClick={onOpenTransferNotice}
        >
          국외 이전 자세히 보기
        </button>
      </div>
    </BottomSheet>
  );
}
