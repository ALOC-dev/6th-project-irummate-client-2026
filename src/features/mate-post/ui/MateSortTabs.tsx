import { useState, type CSSProperties } from 'react';

import type { MateSort } from '../model/types';

const SORTS: ReadonlyArray<[MateSort, string]> = [['new', '최신순'], ['closing', '마감 임박순']];

interface MateSortTabsProps {
  sort: MateSort;
  onChange: (sort: MateSort) => void;
}

// 정렬 탭. 선택 표시는 하단 탭과 같은 렌즈(bottomNav.css의 nav-lens)라, 옮길 때 미끄러지며 잠깐 늘어난다.
export function MateSortTabs({ sort, onChange }: MateSortTabsProps) {
  const activeIndex = SORTS.findIndex(([key]) => key === sort);
  // 처음 그릴 때는 가만히 두고, 탭을 옮길 때만 렌즈를 늘린다.
  const [lens, setLens] = useState({ index: activeIndex, moved: false });
  if (lens.index !== activeIndex) setLens({ index: activeIndex, moved: true });

  return (
    <div
      role="tablist"
      aria-label="정렬"
      className="relative flex h-11 rounded-pill bg-glass-soft p-1 ring-1 ring-inset ring-glass-edge [backdrop-filter:var(--glass-filter)]"
      style={{ '--nav-count': SORTS.length, '--nav-index': activeIndex } as CSSProperties}
    >
      <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-pill" aria-hidden="true">
        <span className="nav-lens">
          <span key={activeIndex} className={['nav-lens-body block h-full rounded-pill bg-surface-card', lens.moved ? 'nav-lens-moving' : ''].join(' ')} />
        </span>
      </span>
      {SORTS.map(([key, label]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={sort === key}
          className={[
            'relative flex-1 rounded-pill text-body-sm transition-[color,transform] duration-[180ms] active:scale-[var(--press-scale)]',
            'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
            sort === key ? 'font-bold text-fg-brand' : 'font-semibold text-fg-muted',
          ].join(' ')}
          onClick={() => onChange(key)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
