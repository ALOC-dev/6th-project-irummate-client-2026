import type { SVGProps } from 'react';

function NoteIcon({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

// 인증 사진 개인정보 안내 2줄.
export function ProofPrivacyNote() {
  return (
    <ul className="flex flex-col gap-2.5 text-[13px] leading-5 text-fg-muted">
      <li className="flex gap-2">
        <NoteIcon className="mt-0.5 size-4 shrink-0 text-mint-600">
          <path d="M20 13c0 5-3.5 7.5-7.7 8.97a1 1 0 0 1-.6 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.17 1.17 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z" />
          <path d="m9 12 2 2 4-4" />
        </NoteIcon>
        <span>
          사진은 검토 후 <b className="text-fg-strong">72시간 이내 영구 삭제</b>돼요
        </span>
      </li>
      <li className="flex gap-2">
        <NoteIcon className="mt-0.5 size-4 shrink-0 text-fg-subtle">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </NoteIcon>
        <span>인증은 보통 하루 안에 끝나요. 끝나면 알림을 보내드려요</span>
      </li>
    </ul>
  );
}
