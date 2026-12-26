import type { ChatMessage } from '../model/types';
import { chatTone } from './chatCategoryStyle';

interface MyMessageBubbleProps {
  message: ChatMessage;
  className?: string;
  /** 실패한 대기 메시지 다시 보내기(같은 clientMessageId) */
  onRetry?: ((pendingId: string) => void) | undefined;
  /** 실패한 대기 메시지 지우기 */
  onDiscard?: ((pendingId: string) => void) | undefined;
}

/** 내 말풍선. 서버 확인 전에는 '보내는 중', 실패하면 안내와 다시 보내기·삭제를 붙인다. */
export function MyMessageBubble({ message, className = '', onRetry, onDiscard }: MyMessageBubbleProps) {
  const failed = message.status === 'failed';
  const { pendingId } = message;
  return (
    <div className={['flex flex-col items-end gap-1', className].join(' ')}>
      <div className="flex w-full items-end justify-end gap-1.5">
        <span className={['shrink-0 text-[10px]', failed ? 'font-semibold text-danger' : 'text-fg-subtle'].join(' ')}>
          {message.status === 'sending' ? '보내는 중' : failed ? '전송 실패' : message.sentAt}
        </span>
        <p className={['m-0 max-w-[72%] break-keep rounded-[20px] rounded-tr-[6px] px-[15px] py-2.5 text-body leading-[22px] text-fg-strong shadow-xs ring-1 ring-inset', chatTone.bubble, message.status ? 'opacity-60' : ''].join(' ')}>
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
