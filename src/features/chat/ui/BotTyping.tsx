import { useEffect, useRef } from 'react';

import { Avatar } from '@shared/ui';

import type { ChatRoomSummary } from '../model/types';

// 음수 지연: 첫 프레임부터 물결 중간에서 시작해, 점이 차례로 깨어나며 튀는 순간이 없다.
const DOT_DELAYS = ['-1.4s', '-1.2s', '-1s'] as const;

/** 이룸봇의 답을 기다리는 동안 답 말풍선 자리에 보이는 점 세 개. 오래 걸리면 글이 이어진다(시간은 CSS가 잰다). */
export function BotTyping({ room }: { room: ChatRoomSummary }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, []);

  return (
    <div ref={ref} className="mt-2.5 flex scroll-mb-24 items-start gap-2 animate-irum-fade-in motion-reduce:animate-none">
      <Avatar name={room.name} seed={room.peerId} size={32} decorative />
      <div className="flex max-w-[72%] flex-col gap-1">
        <span aria-hidden="true" className="text-caption font-semibold text-fg-muted">{room.name}</span>
        <div className="flex h-[42px] w-fit origin-top-left animate-irum-bubble-grow items-center rounded-[20px] motion-reduce:animate-none rounded-tl-[6px] bg-[var(--color-white)] px-[15px] shadow-sm">
          <span className="sr-only">{room.name}이 답을 찾고 있어요</span>
          <span aria-hidden="true" className="flex items-center gap-[5px]">
            {DOT_DELAYS.map((animationDelay) => (
              <span key={animationDelay} className="size-[7px] rounded-pill bg-primary animate-irum-wave motion-reduce:animate-none" style={{ animationDelay }} />
            ))}
          </span>
          <span aria-hidden="true" className="grid animate-irum-unfold motion-reduce:[animation-duration:1ms]">
            <span className="min-w-0 overflow-hidden whitespace-nowrap text-body-sm text-fg-muted before:inline-block before:w-2.5 before:content-['']">답을 찾고 있어요</span>
          </span>
        </div>
      </div>
    </div>
  );
}
