import { BottomSheet, Button } from '@shared/ui';

import { useDevicePushOptIn } from '../hooks/usePushNotifications';

export interface PushOptInSheetProps {
  // 가입을 마친 회원이 홈에 있을 때. 처리방침을 보러 가면 닫히고, 홈에 돌아오면 다시 보인다.
  active: boolean;
  onOpenPrivacyPolicy(): void;
}

// 가입을 마친 뒤 한 번 보이는 기기 알림 안내(이슈 #163). 앱에서만, 아직 고르지 않았을 때만 나온다.
// 받기를 골라야 OS 권한을 묻고 Firebase에서 토큰을 받는다. 닫기(×·바깥 누르기)는 나중에와 같다.
export function PushOptInSheet({ active, onOpenPrivacyPolicy }: PushOptInSheetProps) {
  const optIn = useDevicePushOptIn();
  return (
    <BottomSheet
      open={active && optIn.supported && (optIn.value === null)}
      title="중요한 소식을 알림으로 받아 보세요"
      onClose={optIn.later}
      footer={(
        <div className="flex flex-col gap-2">
          <Button size="lg" fullWidth onClick={() => void optIn.enable()}>알림 받기</Button>
          <Button size="lg" variant="ghost" fullWidth onClick={optIn.later}>나중에</Button>
        </div>
      )}
    >
      <div className="flex flex-col gap-3 break-keep text-body-sm leading-normal text-fg-body">
        <p className="m-0">새 메시지, 매칭, 매이트 모집, 생활관 공지와 인증 결과를 앱을 보고 있지 않을 때도 알려 드려요.</p>
        <p className="m-0 text-fg-muted">
          알림을 보내려고 기기 토큰과 알림 내용을 국외의 Google(Firebase Cloud Messaging)과, iPhone은 Apple(APNs)에 전달해요.
          받지 않아도 모든 기능을 쓸 수 있고, MY의 알림 설정에서 언제든 바꿀 수 있어요.
        </p>
        <button
          type="button"
          className="self-start rounded-control font-semibold text-fg-link underline focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
          onClick={onOpenPrivacyPolicy}
        >
          개인정보 처리방침 보기
        </button>
      </div>
    </BottomSheet>
  );
}
