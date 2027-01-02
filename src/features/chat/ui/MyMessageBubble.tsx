import { useLayoutEffect, useRef } from 'react';

import type { ChatMessage } from '../model/types';
import { chatTone } from './chatCategoryStyle';

interface MyMessageBubbleProps {
  message: ChatMessage;
  className?: string;
  /** 방금 보낸 메시지인지. 처음 그릴 때 입력창 쪽에서 부드럽게 올라오고, 말풍선이 보이도록 화면을 내린다. */
  arriving?: boolean;
  /** 실패한 대기 메시지 다시 보내기(같은 clientMessageId) */
  onRetry?: ((pendingId: string) => void) | undefined;
  /** 실패한 대기 메시지 지우기 */
  onDiscard?: ((pendingId: string) => void) | undefined;
}

/** 내 말풍선. 서버 확인 전에는 '보내는 중', 실패하면 안내와 다시 보내기·삭제를 붙인다. */
export function MyMessageBubble({ message, className = '', arriving = false, onRetry, onDiscard }: MyMessageBubbleProps) {
  const failed = message.status === 'failed';
  const { pendingId } = message;
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (arriving) ref.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    // 새로 붙을 때 한 번만 내린다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={ref} className={['flex scroll-mb-24 flex-col items-end gap-1', className].join(' ')}>
      <div className={['flex w-full items-end justify-end gap-1.5', arriving ? 'origin-bottom-right animate-irum-send motion-reduce:animate-none' : ''].join(' ')}>
        <span className={['shrink-0 text-[10px]', failed ? 'font-semibold text-danger' : 'text-fg-subtle'].join(' ')}>
          {message.status === 'sending' ? '보내는 중' : failed ? '전송 실패' : message.sentAt}
        </span>
        <p className={['m-0 max-w-[72%] break-keep rounded-[20px] rounded-tr-[6px] px-[15px] py-2.5 text-body leading-[22px] shadow-sm transition-opacity duration-[var(--duration-base)]', chatTone.bubble, message.status ? 'opacity-60' : ''].join(' ')}>
          {message.text}
        </p>
      </div>
      {failed && pendingId ? (
        <p role="alert" className="m-0 flex items-center gap-2 text-caption text-fg-muted">
          {message.failure}
          <button type="button" className="font-bold text-fg-link underline" onClick={() => onRetry?.(pendingId)}>다시 보내기</button>
          <button type="button" className="font-bold text-fg-muted underline" onClick={() => onDiscard?.(pendingId)}>삭제</button>
        </p>
      ) : null}
    </div>
  );
}
