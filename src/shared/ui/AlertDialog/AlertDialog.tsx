import { useEffect, useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { attachLiquidGlass, usePresence } from '@shared/lib';

import { Button, type ButtonVariant } from '../Button/Button';

const refract = (element: HTMLElement | null) => (element ? attachLiquidGlass(element, { radius: 32 }) : undefined);

export interface AlertDialogProps {
  open: boolean;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  cancelLabel?: string;
  confirmLabel: string;
  confirmVariant?: ButtonVariant;
  confirmDisabled?: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** 화면 가운데 뜨는 확인창. 되돌리기 어려운 동작 전에 한 번 더 묻는다. */
export function AlertDialog({
  open,
  title,
  description,
  children,
  cancelLabel = '취소',
  confirmLabel,
  confirmVariant = 'primary',
  confirmDisabled = false,
  loading = false,
  onCancel,
  onConfirm,
}: AlertDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const { present, closing, onAnimationEnd } = usePresence(open);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onCancel, open]);

  if (!present) return null;

  return createPortal(
    <div className={['fixed inset-0 z-50 flex items-center justify-center px-6', closing ? 'pointer-events-none' : ''].join(' ')} role="presentation">
      <button
        type="button"
        tabIndex={-1}
        aria-label="확인창 닫기"
        className={[
          'absolute inset-0 cursor-default confirm-veil motion-reduce:animate-none',
          closing ? 'animate-irum-fade-out' : 'animate-irum-fade-in',
        ].join(' ')}
        onClick={onCancel}
      />
      <section
        ref={refract}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className={[
          'relative z-10 max-h-[80dvh] w-full max-w-[340px] overflow-y-auto rounded-sheet glass-panel confirm-panel px-5 pb-5 pt-6 motion-reduce:animate-none',
          closing ? 'animate-irum-rise-out' : 'animate-irum-rise-in',
        ].join(' ')}
        onAnimationEnd={onAnimationEnd}
      >
        <h2 id={titleId} className="m-0 text-center text-title-3 leading-6 font-bold tracking-irum-tight text-fg-strong">{title}</h2>
        {description ? <div id={descriptionId} className="mt-1.5 text-center text-body-sm text-fg-muted">{description}</div> : null}
        {children ? <div className="mt-4">{children}</div> : null}
        <div className="mt-5 flex gap-2">
          <Button variant="secondary" className="flex-1" disabled={loading} onClick={onCancel}>{cancelLabel}</Button>
          <Button variant={confirmVariant} className="flex-1" disabled={confirmDisabled} loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
