import { useEffect, useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { attachLiquidGlass, usePresence } from '@shared/lib';

const refract = (element: HTMLElement | null) => (element ? attachLiquidGlass(element, { radius: 32, openBottom: true, afterMotion: true }) : undefined);

export interface BottomSheetProps {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** 보이는 머리글과 닫기(×)를 뺀다. 제목은 화면 읽기 프로그램에만 알린다. */
  hideHeader?: boolean;
  /** confirm: 되돌리기 어려운 선택을 묻는 시트. 뒤 화면을 더 어둡고 흐리게 한다. */
  tone?: 'default' | 'confirm';
}

export function BottomSheet({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  hideHeader = false,
  tone = 'default',
}: BottomSheetProps) {
  const titleId = useId();
  const descriptionId = useId();
  const { present, closing, onAnimationEnd } = usePresence(open);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, open]);

  if (!present) return null;

  // document.body에 바로 그린다. 레이아웃 안(예: StepFormLayout 본문의 mask-image 스크롤 영역)에 그리면
  // 그 영역이 새 쌓임 맥락이 되어 fixed z-50이 갇히고, 뒤에 오는 하단 버튼이 시트 위에 그려져 클릭을 가로챈다.
  // 폼 밖으로 빠지므로 시트 버튼이 폼을 제출하지도 않는다.
  return createPortal(
    // 닫히는 중에는 아래 화면을 바로 누를 수 있게 누르기를 통과시킨다.
    <div className={['fixed inset-0 z-50 flex items-end justify-center', closing ? 'pointer-events-none' : ''].join(' ')} role="presentation">
      <button
        type="button"
        className={[
          'absolute inset-0 cursor-default motion-reduce:animate-none',
          tone === 'confirm' ? 'confirm-veil' : 'bg-surface-overlay',
          closing ? 'animate-irum-fade-out' : 'animate-irum-fade-in',
        ].join(' ')}
        aria-label="시트 닫기"
        onClick={onClose}
      />
      <section
        ref={refract}
        role="dialog"
        aria-modal="true"
        aria-labelledby={hideHeader ? undefined : titleId}
        aria-label={hideHeader ? title : undefined}
        aria-describedby={description ? descriptionId : undefined}
        className={[
          'relative z-10 flex max-h-[88dvh] w-full flex-col max-w-[480px] overflow-hidden rounded-t-sheet glass-panel motion-reduce:animate-none',
          tone === 'confirm' ? 'confirm-panel' : '',
          closing ? 'animate-irum-sheet-out' : 'animate-irum-sheet-in',
        ].join(' ')}
        onAnimationEnd={onAnimationEnd}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-pill bg-ink-200" aria-hidden="true" />
        {hideHeader ? null : <header className="flex shrink-0 items-start justify-between gap-4 px-5 pb-3 pt-4">
          <div>
            <h2 id={titleId} className="text-title-2 font-bold tracking-irum-tight text-fg-strong">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="mt-1 text-body-sm text-fg-muted">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            className="-mr-1 flex size-11 shrink-0 items-center justify-center rounded-pill text-title-2 text-fg-muted transition-colors hover:bg-primary-soft focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
            aria-label="닫기"
            onClick={onClose}
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>}
        {/* 본문만 스크롤한다. 머리글·하단 버튼을 뺀 나머지 높이를 써서, 버튼이 여러 줄이어도 화면 밖으로 밀리지 않는다. */}
        <div className={['min-h-0 overflow-y-auto px-5', hideHeader ? 'pt-5 pb-[calc(1.25rem+var(--safe-area-bottom))]' : 'pb-5'].join(' ')}>{children}</div>
        {footer ? (
          <footer className="shrink-0 border-t border-border-subtle px-5 pb-[calc(1rem+var(--safe-area-bottom))] pt-3">
            {footer}
          </footer>
        ) : null}
      </section>
    </div>,
    document.body,
  );
}
