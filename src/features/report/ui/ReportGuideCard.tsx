import { Icon } from '@shared/ui';

/** MY 맨 위에 늘 있는 신고 방법 카드. 누르면 ReportGuideSheet를 연다. */
export function ReportGuideCard({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      className={[
        'flex min-h-15 w-full items-center gap-3 rounded-card bg-surface-card px-4 py-2 text-left shadow-glass ring-1 ring-inset ring-glass-edge [backdrop-filter:var(--glass-filter)]',
        'transition-transform duration-[var(--duration-fast)] ease-irum-out active:scale-[0.985] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
      ].join(' ')}
      onClick={onOpen}
    >
      <Icon name="report" className="size-6 shrink-0 text-primary" />
      <span className="min-w-0 flex-1">
        <span className="block text-body-sm leading-5 font-bold tracking-irum-tight text-fg-strong">글과 메시지 신고 방법</span>
        <span className="block text-caption leading-[17px] text-fg-muted">매이트는 밀고 채팅은 꾹 눌러요</span>
      </span>
      <Icon name="caret-right" className="size-4 shrink-0 text-ink-300" />
    </button>
  );
}
