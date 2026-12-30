import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import { attachLiquidGlass, usePresence } from '@shared/lib';
import { Icon } from '@shared/ui';

const ITEM_HEIGHT = 52;
const ITEM = 'flex h-[52px] w-full items-center justify-between px-4 text-body font-semibold text-danger active:bg-danger-soft focus:outline-none focus-visible:bg-danger-soft';
const GAP = 8;
const refract = (element: HTMLElement | null) => (element ? attachLiquidGlass(element, { radius: 18, bezel: 16 }) : undefined);

export interface PressedMessage {
  text: string;
  rect: DOMRect;
}

interface MessageMenuProps {
  open: boolean;
  pressed: PressedMessage | null;
  onClose: () => void;
  onReport: () => void;
  /** 넘기지 않으면 차단하기가 없다. */
  onBlock?: (() => void) | undefined;
}

/** 말풍선을 꾹 눌렀을 때 뜨는 메뉴. 누른 말풍선만 밝게 남기고 그 아래(자리가 없으면 위)에 띄운다. */
export function MessageMenu({ open, pressed, onClose, onReport, onBlock }: MessageMenuProps) {
  const item = useRef<HTMLButtonElement>(null);
  const { present, closing, onAnimationEnd } = usePresence(open && pressed !== null);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    item.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, open]);

  if (!present || !pressed) return null;

  const { rect, text } = pressed;
  const menuHeight = ITEM_HEIGHT * (onBlock ? 2 : 1);
  const below = rect.bottom + GAP + menuHeight + GAP <= window.innerHeight;
  const top = below ? rect.bottom + GAP : Math.max(GAP, rect.top - GAP - menuHeight);

  return createPortal(
    <div className={['fixed inset-0 z-50 select-none', closing ? 'pointer-events-none' : ''].join(' ')} role="presentation">
      {/* 꾹 누른 손을 떼는 동작이 클릭으로 잡혀 바로 닫히지 않도록, 새로 누를 때 닫는다. */}
      <div
        className={['absolute inset-0 bg-surface-overlay motion-reduce:animate-none', closing ? 'animate-irum-fade-out' : 'animate-irum-fade-in'].join(' ')}
        onPointerDown={onClose}
        onContextMenu={(event) => event.preventDefault()}
        onAnimationEnd={onAnimationEnd}
      />
      <p
        aria-hidden="true"
        className={[
          'pointer-events-none absolute m-0 break-keep rounded-[20px] rounded-tl-[6px] bg-[var(--color-white)] px-[15px] py-2.5 text-body leading-[22px] text-fg-strong shadow-sm',
          closing ? 'animate-irum-fade-out' : '',
        ].join(' ')}
        style={{ top: rect.top, left: rect.left, width: Math.ceil(rect.width), minHeight: rect.height }}
      >
        {text}
      </p>
      <div
        ref={refract}
        role="menu"
        aria-label="메시지 메뉴"
        className={[
          'absolute w-[168px] overflow-hidden rounded-control glass-panel glass-bubble motion-reduce:animate-none',
          closing ? 'animate-irum-rise-out' : 'animate-irum-rise-in',
        ].join(' ')}
        style={{ top, left: rect.left }}
      >
        <button
          ref={item}
          type="button"
          role="menuitem"
          className={ITEM}
          onClick={onReport}
        >
          신고하기
          <Icon name="report" className="size-5" />
        </button>
        {onBlock ? (
          <>
            <div aria-hidden="true" className="mx-4 -mt-px h-px bg-border-subtle" />
            <button type="button" role="menuitem" className={ITEM} onClick={onBlock}>
              차단하기
              <Icon name="block" className="size-5" />
            </button>
          </>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
