import type { ReactNode } from 'react';

import { cx, Person, SPRING } from './parts';
import { useTimeline, type TimelineLoop } from './useTimeline';

type ChatItem = { from: 'them' | 'me'; text: string; at: number } | { from: 'typing'; at: number; until: number };

const CHAT: readonly ChatItem[] = [
  { from: 'typing', at: 0, until: 1 },
  { from: 'them', text: '오늘 저녁 학식 같이 갈 사람?', at: 1 },
  { from: 'me', text: '저요! 6시에 정문에서 봬요', at: 2 },
  { from: 'typing', at: 3, until: 4 },
  { from: 'them', text: '좋아요, 그때 봬요', at: 4 },
  { from: 'me', text: '가는 길에 연락할게요', at: 5 },
];
const CHAT_DELAYS = [1100, 1300, 1000, 1100, 1300] as const;
const CHAT_LOOP: TimelineLoop = { hold: 2600, gap: 600 };

export function ChatScene({ active }: { active: boolean }) {
  const step = useTimeline(active, CHAT_DELAYS, CHAT_LOOP);

  return (
    <div
      className={cx(
        'flex h-full w-full max-w-[320px] flex-col justify-end gap-2 overflow-hidden px-[18px] pb-9',
        '[mask-image:linear-gradient(to_bottom,transparent,black_28%)] transition-opacity duration-300',
        step < 0 ? 'opacity-0' : 'opacity-100',
      )}
    >
      {CHAT.map((item, i) => {
        const visible = item.from === 'typing' ? step >= item.at && step < item.until : step >= item.at;
        return (
          <ChatRow key={i} visible={visible} from={item.from}>
            {item.from === 'typing' ? <TypingDots /> : item.text}
          </ChatRow>
        );
      })}
    </div>
  );
}

function ChatRow({ visible, from, children }: { visible: boolean; from: 'them' | 'me' | 'typing'; children: ReactNode }) {
  const mine = from === 'me';
  return (
    <div
      className="grid transition-[grid-template-rows] duration-[var(--duration-spring)] ease-irum-glide motion-reduce:transition-none"
      style={{ gridTemplateRows: visible ? '1fr' : '0fr' }}
    >
      <div className={cx('flex min-h-0 items-end gap-2', mine ? 'justify-end' : 'justify-start')}>
        {!mine ? (
          <span className={cx('grid size-7 shrink-0 place-items-center rounded-pill bg-(--color-blue-100) text-primary transition-opacity duration-300', visible ? 'opacity-100' : 'opacity-0')}>
            <Person className="size-4.5" />
          </span>
        ) : null}
        <span
          className={cx(
            'max-w-[78%] px-3.5 py-2.5 text-body-sm leading-5 break-keep',
            SPRING,
            mine
              ? 'origin-bottom-right rounded-[20px] rounded-br-[6px] bg-linear-to-br from-(--color-blue-400) to-primary text-fg-on-brand shadow-brand ease-irum-bounce'
              : 'origin-bottom-left rounded-[20px] rounded-bl-[6px] bg-surface-card text-fg-strong shadow-xs [backdrop-filter:var(--glass-filter)] ease-irum-glide',
          )}
          style={{
            transform: visible ? 'translate(0, 0) scale(1)' : mine ? 'translate(10px, 26px) scale(0.55)' : 'translate(-4px, 8px) scale(0.9)',
            opacity: visible ? 1 : 0,
          }}
        >
          {children}
        </span>
      </div>
    </div>
  );
}

function TypingDots() {
  return (
    <span className="flex h-5 items-center gap-1 px-1">
      {[0, 1, 2].map((d) => (
        <span key={d} className="size-1.5 rounded-pill bg-ink-400 animate-irum-typing" style={{ animationDelay: `${d * 160}ms` }} />
      ))}
    </span>
  );
}

