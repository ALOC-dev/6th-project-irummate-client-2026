import type { ChatMessage } from '../model/types';
import { useLongPress } from '../hooks/useLongPress';

const BUBBLE = 'm-0 break-keep rounded-[20px] rounded-tl-[6px] bg-glass-input px-[15px] py-2.5 text-body leading-[22px] text-fg-strong shadow-xs ring-1 ring-inset ring-glass-edge [backdrop-filter:var(--glass-filter)]';

interface OtherMessageBubbleProps {
  message: ChatMessage;
  /** 말풍선을 꾹 눌렀을 때. 넘기지 않으면 보통 말풍선이다. */
  onLongPress?: ((message: ChatMessage, rect: DOMRect) => void) | undefined;
}

/** 상대 말풍선 */
export function OtherMessageBubble({ message, onLongPress }: OtherMessageBubbleProps) {
  const press = useLongPress<HTMLParagraphElement>((element) => onLongPress?.(message, element.getBoundingClientRect()));
  if (!onLongPress) return <p className={BUBBLE}>{message.text}</p>;
  return (
    <p
      {...press}
      tabIndex={0}
      aria-haspopup="menu"
      className={`${BUBBLE} touch-manipulation select-none focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] [-webkit-touch-callout:none]`}
    >
      {message.text}
    </p>
  );
}
