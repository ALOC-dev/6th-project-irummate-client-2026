import { Icon } from '@shared/ui';

// 인증 사진 개인정보 안내 2줄. 첫 줄은 동의안 E(이미지 보유 기간)의 원문 문장이다.
export function ProofPrivacyNote() {
  return (
    <ul className="flex flex-col gap-2.5 text-[13px] leading-5 text-fg-muted">
      <li className="flex gap-2">
        <Icon name="shield-check" className="mt-0.5 size-4 shrink-0 text-mint-600" />
        <span>
          승인·반려 또는 심사 중 신청 철회 시 <b className="text-fg-strong">지체 없이 삭제</b>합니다. 심사 중인 사진은 제출 시점부터 7일이
          되면 삭제 대상이 되고, 해당 신청은 만료 처리합니다.
        </span>
      </li>
      <li className="flex gap-2">
        <Icon name="clock" className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
        <span>인증은 보통 하루 안에 끝나요. 끝나면 알림을 보내드려요</span>
      </li>
    </ul>
  );
}
