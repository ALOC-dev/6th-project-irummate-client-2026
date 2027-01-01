import { Icon } from '@shared/ui';

// 인증 사진 개인정보 안내 2줄.
export function ProofPrivacyNote() {
  return (
    <ul className="flex flex-col gap-2.5 text-[13px] leading-5 text-fg-muted">
      <li className="flex gap-2">
        <Icon name="shield-check" className="mt-0.5 size-4 shrink-0 text-mint-600" />
        <span>
          사진은 승인·반려되면 <b className="text-fg-strong">지체 없이 삭제</b>돼요. 심사가 끝나지 않아도 제출 후 7일 안에 삭제돼요
        </span>
      </li>
      <li className="flex gap-2">
        <Icon name="clock" className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
        <span>인증은 보통 하루 안에 끝나요. 끝나면 알림을 보내드려요</span>
      </li>
    </ul>
  );
}
