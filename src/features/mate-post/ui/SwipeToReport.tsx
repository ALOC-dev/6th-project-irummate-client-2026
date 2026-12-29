import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';

import { Icon } from '@shared/ui';

const ACTION_WIDTH = 76;
const GAP = 10;
const OPEN_OFFSET = ACTION_WIDTH + GAP;
// 이만큼 움직인 뒤 가로인지 세로인지 정한다. 세로면 목록 스크롤에 맡긴다.
const DIRECTION_SLOP = 8;

interface SwipeToReportProps {
  /** 스크린리더용 이름 */
  label: string;
  onReport: () => void;
  /** 처음 온 사람에게 살짝 밀렸다 돌아오는 모습을 보여 준다. 카드를 만지면 멈춘다. */
  demo?: boolean;
  /** 직접 밀어서(또는 키보드로) 신고 버튼을 열었을 때 */
  onOpened?: (() => void) | undefined;
  children: ReactNode;
}

/** 카드를 왼쪽으로 밀면 오른쪽에 신고 버튼이 나온다. 키보드로는 신고 버튼에 초점이 가면 열린다. */
export function SwipeToReport({ label, onReport, demo = false, onOpened, children }: SwipeToReportProps) {
  const root = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; from: number } | null>(null);
  const swiped = useRef(false);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [touched, setTouched] = useState(false);
  const demoing = demo && !touched;
  const opened = offset > 0 && !dragging;

  useEffect(() => {
    if (!opened) return undefined;
    const closeOutside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOffset(0);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [opened]);

  const onPointerDown = (event: PointerEvent) => {
    swiped.current = false;
    setTouched(true);
    if (event.button !== 0) return;
    start.current = { x: event.clientX, y: event.clientY, from: offset };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const from = start.current;
    if (!from) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (!dragging) {
      if (Math.hypot(dx, dy) < DIRECTION_SLOP) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        start.current = null;
        return;
      }
      swiped.current = true;
      setDragging(true);
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    const next = Math.max(0, from.from - dx);
    // 다 열린 뒤에는 조금만 더 따라온다.
    setOffset(next <= OPEN_OFFSET ? next : OPEN_OFFSET + (next - OPEN_OFFSET) * 0.2);
  };

  const finish = () => {
    const from = start.current;
    start.current = null;
    if (!dragging || !from) return;
    setDragging(false);
    // 열 때는 1/3만 밀어도 열리고, 닫을 때는 1/3만 되밀어도 닫힌다.
    const threshold = from.from > 0 ? OPEN_OFFSET * (2 / 3) : OPEN_OFFSET / 3;
    const opening = offset > threshold;
    setOffset(opening ? OPEN_OFFSET : 0);
    if (opening) onOpened?.();
  };

  // 밀고 난 손을 뗄 때와, 열린 카드를 누를 때는 상세가 열리지 않게 막는다.
  const onCardClick = (event: MouseEvent) => {
    if (!swiped.current && offset === 0) return;
    event.preventDefault();
    event.stopPropagation();
    if (!swiped.current) setOffset(0);
    swiped.current = false;
  };

  const motion = dragging ? '' : 'duration-[var(--duration-slow)] ease-irum-out motion-reduce:transition-none';

  return (
    <div ref={root} className="relative">
      <div
        className={['touch-pan-y select-none transition-transform', dragging ? 'transition-none' : motion, demoing ? 'animate-irum-swipe-demo motion-reduce:animate-none' : ''].join(' ')}
        style={offset ? { transform: `translateX(${-offset}px)` } : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finish}
        onPointerCancel={finish}
        onClickCapture={onCardClick}
        onDragStart={(event) => event.preventDefault()}
      >
        {children}
      </div>
      {/* 카드가 반투명이라 뒤에 깔면 비친다. 밀려난 자리만큼만 폭을 준다. */}
      <button
        type="button"
        aria-label={label}
        className={[
          'absolute inset-y-0 right-0 flex items-center justify-center overflow-hidden rounded-card bg-danger text-fg-on-brand transition-[width]',
          'active:bg-danger-pressed focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
          dragging ? 'transition-none' : motion,
          demoing ? 'animate-irum-swipe-demo-action motion-reduce:animate-none' : '',
        ].join(' ')}
        style={{ width: Math.max(0, offset - GAP) }}
        onFocus={() => {
          setTouched(true);
          setOffset(OPEN_OFFSET);
          onOpened?.();
        }}
        onBlur={() => setOffset(0)}
        onClick={() => {
          setOffset(0);
          onReport();
        }}
      >
        <span className="flex shrink-0 flex-col items-center gap-1 text-caption font-bold whitespace-nowrap">
          <Icon name="report" className="size-6" />
          신고
        </span>
      </button>
    </div>
  );
}
