import type { ReactNode } from 'react';

import { Icon } from '../Icon/Icon';

export type ListItemIconTone = 'brand' | 'sky' | 'mint' | 'sun' | 'peach' | 'ink' | 'plain';

export interface ListItemProps {
  title: ReactNode;
  /** 제목 아래 보조 문구. 예: '3일 전 수정' */
  subtitle?: ReactNode;
  /** 아이콘 모양(svg 등). 넘기면 색 타일 안에 그린다. iconTone이 plain이면 타일 없이 아이콘만 둔다. */
  icon?: ReactNode;
  iconTone?: ListItemIconTone;
  /** icon 대신 왼쪽에 둘 요소(예: Avatar). */
  leading?: ReactNode;
  /** 화살표 앞에 둘 요소(예: 숫자, Switch). */
  trailing?: ReactNode;
  chevron?: boolean;
  /** 넘기면 줄 전체를 눌러 부를 수 있다. trailing은 버튼 밖에 두어 따로 눌린다. */
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}

const TILE = 'size-10.5 rounded-[15px] shadow-[var(--glass-highlight)] ring-1 ring-inset ring-glass-edge [&>svg]:size-5';

const TONES: Record<ListItemIconTone, string> = {
  brand: 'bg-primary-soft text-primary',
  sky: 'bg-info-soft text-info',
  mint: 'bg-mint-100 text-mint-600',
  sun: 'bg-sun-100 text-sun-600',
  peach: 'bg-peach-100 text-coral-500',
  ink: 'bg-surface-icon text-ink-700',
  plain: 'size-6 text-fg-strong [&>svg]:size-6',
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
  const lead = leading ?? (icon ? (
    <span
      aria-hidden="true"
      className={[
        'inline-flex shrink-0 items-center justify-center',
        iconTone === 'plain' ? '' : TILE,
        TONES[iconTone],
      ].join(' ')}
    >
      {icon}
    </span>
  ) : null);

  const text = (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-body font-medium tracking-irum-normal text-fg-strong">{title}</span>
      {subtitle ? <span className="mt-0.5 block text-caption break-keep text-fg-subtle">{subtitle}</span> : null}
    </span>
  );

  const arrow = chevron ? (
    <Icon name="caret-right" className="size-4 shrink-0 text-ink-300" />
  ) : null;

  const row = ['flex min-h-15 w-full items-center gap-3.5 py-3 text-left', className].filter(Boolean).join(' ');

  if (!onClick) {
    return <div className={row}>{lead}{text}{trailing}{arrow}</div>;
  }

  // trailing(예: Switch)을 버튼 안에 넣으면 버튼 안에 버튼이 되고, 스위치 클릭이 줄까지 올라가 두 동작이 함께 실행된다.
  // 그래서 trailing은 버튼 밖 형제로 두고, 버튼의 ::after를 줄 전체에 덮어 나머지 영역은 그대로 줄 클릭이 되게 한다.
  // trailing은 relative z-10으로 그 덮개 위에 올려 자기 클릭만 받는다.
  return (
    <div
      className={[
        'relative',
        row,
        'transition-opacity duration-[var(--duration-fast)] has-[>button:active]:opacity-60 has-[>button:disabled]:cursor-not-allowed has-[>button:disabled]:opacity-40',
      ].join(' ')}
    >
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="flex min-w-0 flex-1 items-center gap-3.5 text-left after:absolute after:inset-0 after:rounded-[inherit] focus-visible:outline-none focus-visible:after:shadow-[var(--focus-ring)] disabled:cursor-not-allowed"
      >
        {lead}
        {text}
      </button>
      {trailing ? <span className="relative z-10 inline-flex shrink-0 items-center">{trailing}</span> : null}
      {arrow}
    </div>
  );
}
