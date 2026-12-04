import { useRef, type KeyboardEvent } from 'react';

export type ProfileTab = 'life' | 'intro';

interface ProfileTabsProps {
  value: ProfileTab;
  items: readonly { key: ProfileTab; label: string }[];
  onChange(tab: ProfileTab): void;
  // 탭과 이어진 내용 영역 id 앞부분
  panelId: string;
}

// 밑줄 탭(v1.6 Tabs underline). 화살표 키로 옮기고, 스크린리더가 "탭, 2개 중 1번째, 선택됨"으로 읽는다.
// 지원의 모집 게시판 정렬 탭과 겹치는 부분이 있어, 두 곳이 같아지면 공통 UI로 합칠 후보다.
export function ProfileTabs({ value, items, onChange, panelId }: ProfileTabsProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next = (index + (event.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
    const item = items[next];
    if (!item) return;
    onChange(item.key);
    refs.current[next]?.focus();
  };

  return (
    <div role="tablist" className="flex border-b border-border-subtle">
      {items.map((item, index) => {
        const selected = item.key === value;
        return (
          <button
            key={item.key}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="tab"
            id={`${panelId}-tab-${item.key}`}
            aria-selected={selected}
            aria-controls={`${panelId}-${item.key}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.key)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={[
              '-mb-px h-11 flex-1 border-b-2 text-body font-semibold transition-colors duration-[var(--duration-fast)]',
              'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
              selected ? 'border-primary text-fg-strong' : 'border-transparent text-fg-subtle',
            ].join(' ')}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
