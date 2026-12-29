import { useState, type CSSProperties, type ReactNode } from 'react';

import { attachLiquidGlass } from '@shared/lib';

const refract = (element: HTMLElement | null) => (element ? attachLiquidGlass(element, { radius: 32, bezel: 26, strength: 28, gentle: true, blur: 8, tone: 'saturate(180%)' }) : undefined);

export interface BottomNavItem<Key extends string = string> {
  key: Key;
  label: string;
  icon: ReactNode;
  activeIcon?: ReactNode;
}

export interface BottomNavProps<Key extends string = string> {
  items: readonly BottomNavItem<Key>[];
  activeKey: Key;
  onSelect: (key: Key) => void;
  label?: string;
}

export function BottomNav<Key extends string>({
  items,
  activeKey,
  onSelect,
  label = '하단 탭',
}: BottomNavProps<Key>) {
  const activeIndex = items.findIndex((item) => item.key === activeKey);
  // 처음 그릴 때는 가만히 두고, 탭을 옮길 때만 렌즈를 늘린다.
  const [lens, setLens] = useState({ index: activeIndex, moved: false });
  if (lens.index !== activeIndex) setLens({ index: activeIndex, moved: true });

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[calc(var(--bottom-nav-gap)+var(--safe-area-bottom))]">
      <nav
        aria-label={label}
        className="pointer-events-auto relative mx-auto flex h-[var(--bottom-nav-height)] w-full max-w-[448px] rounded-pill p-1 shadow-[0_8px_24px_rgb(17_24_39/8%)]"
        style={{ '--nav-count': items.length, '--nav-index': activeIndex } as CSSProperties}
      >
        <span ref={refract} className="nav-glass" aria-hidden="true" />
        {activeIndex >= 0 ? (
          <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-pill" aria-hidden="true">
            <span className="nav-lens">
              <span key={activeIndex} className={['nav-lens-body block h-full rounded-pill bg-glass-soft', lens.moved ? 'nav-lens-moving' : ''].join(' ')} />
            </span>
          </span>
        ) : null}
        {items.map((item) => {
          const active = item.key === activeKey;
          return (
            <button
              key={item.key}
              type="button"
              className={[
                'relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-pill text-micro leading-[14px]',
                'transition-[color,transform] duration-[180ms] active:scale-[var(--press-scale)]',
                'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
                active ? 'font-bold text-fg-brand' : 'font-medium text-fg-body',
              ].join(' ')}
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelect(item.key)}
            >
              <span className="flex size-[22px] items-center justify-center" aria-hidden="true">
                {active && item.activeIcon ? item.activeIcon : item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
