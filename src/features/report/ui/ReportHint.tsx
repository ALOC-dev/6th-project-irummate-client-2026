import { useEffect, useRef } from 'react';

import { Icon } from '@shared/ui';

import type { ReportHintPlace } from '../model/reportHintSeen';
import { GestureArt } from './GestureArt';

interface ReportHintProps {
  place: ReportHintPlace;
  closing: boolean;
  onShown: () => void;
  onClose: () => void;
}

const DESCRIPTION = '필요할 때 신고할 수 있어요';

/** 처음 한 번 나오는 신고 방법 힌트. 화면을 덮지 않고 목록·대화 안에 자리를 차지한다. */
export function ReportHint({ place, closing, onShown, onClose }: ReportHintProps) {
  const root = useRef<HTMLDivElement>(null);
  const isChat = place === 'chat';

  useEffect(() => {
    if (!root.current || typeof IntersectionObserver === 'undefined') {
      onShown();
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      onShown();
    }, { threshold: 0.6 });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [onShown]);

  return (
    <div
      ref={root}
      role="note"
      className={[
        'grid transition-[grid-template-rows,margin,opacity] duration-[var(--duration-base)] ease-irum-out',
        // 접힐 때 부모의 간격(목록 12px, 대화 4px)까지 함께 줄인다.
        closing ? `pointer-events-none grid-rows-[0fr] opacity-0 ${isChat ? '-mb-1' : '-mb-3'}` : 'grid-rows-[1fr]',
      ].join(' ')}
    >
      <div className={['min-h-0', closing ? 'overflow-hidden' : ''].join(' ')}>
        <div
          className={[
            'relative flex min-h-14 items-center gap-2.5 rounded-control pr-1',
            isChat
              ? 'ml-10 mt-1.5 w-fit max-w-[calc(100%-40px)] bg-primary-tint pl-3 before:absolute before:-top-[5px] before:left-5 before:size-3.5 before:rotate-45 before:rounded-[4px] before:bg-inherit'
              : 'bg-primary-soft pl-3.5',
          ].join(' ')}
        >
          <GestureArt gesture={isChat ? 'press' : 'swipe'} />
          <div className="min-w-0 flex-1 break-keep">
            <p className="m-0 text-body-sm leading-5 font-bold tracking-irum-tight text-fg-strong">
              {isChat ? '메시지를 꾹 눌러 보세요' : '카드를 왼쪽으로 밀어 보세요'}
            </p>
            <p className="m-0 text-caption leading-[17px] text-fg-muted">{DESCRIPTION}</p>
          </div>
          <button
            type="button"
            aria-label="신고 방법 안내 닫기"
            className="flex size-11 shrink-0 items-center justify-center rounded-pill text-fg-muted active:bg-primary-soft focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
            onClick={onClose}
          >
            <Icon name="x" className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
