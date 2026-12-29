import { useState } from 'react';

import type { ChatMessage } from '../model/types';
import { useLongPress } from '../hooks/useLongPress';

const BUBBLE = 'm-0 break-keep rounded-[20px] rounded-tl-[6px] bg-glass-input px-[15px] py-2.5 text-body leading-[22px] text-fg-strong shadow-xs ring-1 ring-inset ring-glass-edge [backdrop-filter:var(--glass-filter)]';

interface OtherMessageBubbleProps {
  message: ChatMessage;
  /** 말풍선을 꾹 눌렀을 때. 넘기지 않으면 보통 말풍선이다. */
  onLongPress?: ((message: ChatMessage, rect: DOMRect) => void) | undefined;
  /** 처음 온 사람에게 꾹 눌리는 모습을 보여 준다. 말풍선을 만지면 멈춘다. */
  demo?: boolean;
}

/** 상대 말풍선 */
export function OtherMessageBubble({ message, onLongPress, demo = false }: OtherMessageBubbleProps) {
  const [touched, setTouched] = useState(false);
  const press = useLongPress<HTMLParagraphElement>((element) => onLongPress?.(message, element.getBoundingClientRect()));
  if (!onLongPress) return <p className={BUBBLE}>{message.text}</p>;
  return (
    <p
      {...press}
      onPointerDownCapture={() => setTouched(true)}
      tabIndex={0}
      aria-haspopup="menu"
      className={`${BUBBLE} touch-manipulation select-none focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] [-webkit-touch-callout:none] ${demo && !touched ? 'animate-irum-press-demo motion-reduce:animate-none' : ''}`}
    >
      {message.text}
    </p>
  );
}
