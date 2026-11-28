import type { ReactNode } from 'react';

export type ListItemIconTone = 'brand' | 'sky' | 'mint' | 'sun' | 'peach';

export interface ListItemProps {
  title: ReactNode;
  /** 제목 아래 보조 문구. 예: '3일 전 수정' */
  subtitle?: ReactNode;
  /** 아이콘 모양(svg 등). 넘기면 색 타일 안에 그린다. */
  icon?: ReactNode;
  iconTone?: ListItemIconTone;
  /** icon 대신 왼쪽에 둘 요소(예: Avatar). */
  leading?: ReactNode;
  /** 화살표 앞에 둘 요소(예: 숫자, Switch). */
  trailing?: ReactNode;
  chevron?: boolean;
  /** 넘기면 줄 전체가 버튼이 된다. */
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}

const TONES: Record<ListItemIconTone, string> = {
  brand: 'bg-primary-soft text-primary',
  sky: 'bg-info-soft text-info',
  mint: 'bg-mint-100 text-mint-600',
  sun: 'bg-sun-100 text-sun-600',
  peach: 'bg-peach-100 text-coral-500',
};

/** 목록 한 줄(IrumGlass.ListItem). 줄 사이 구분선은 감싸는 쪽에서 divide-y divide-border-subtle로 그린다. */
export function ListItem({
  title,
  subtitle,
  icon,
  iconTone = 'brand',
  leading,
  trailing,
  chevron = true,
  onClick,
  disabled,
  className,
}: ListItemProps) {
  const content = (
    <>
      {leading ?? (icon ? (
        <span
          aria-hidden="true"
          className={[
            'inline-flex size-10.5 shrink-0 items-center justify-center rounded-[15px] shadow-[var(--glass-highlight)] ring-1 ring-inset ring-glass-edge [&>svg]:size-5',
            TONES[iconTone],
          ].join(' ')}
        >
          {icon}
        </span>
      ) : null)}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-medium tracking-irum-normal text-fg-strong">{title}</span>
        {subtitle ? <span className="mt-0.5 block text-caption break-keep text-fg-subtle">{subtitle}</span> : null}
      </span>
      {trailing}
      {chevron ? (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4.5 shrink-0 text-ink-300" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m9 18 6-6-6-6" />
        </svg>
      ) : null}
    </>
  );

  const classes = [
    'flex min-h-15 w-full items-center gap-3.5 py-3 text-left',
    onClick && 'transition-opacity duration-[var(--duration-fast)] active:opacity-60 focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-40',
    className,
  ].filter(Boolean).join(' ');

  if (onClick) {
    return (
      <button type="button" onClick={onClick} disabled={disabled} className={classes}>
        {content}
      </button>
    );
  }

  return <div className={classes}>{content}</div>;
}
