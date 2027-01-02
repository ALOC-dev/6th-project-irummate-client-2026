import { useId, useState } from 'react';

import { BottomSheet, Button } from '@shared/ui';

export interface ReasonSheetProps {
  open: boolean;
  title: string;
  description: string;
  label: string;
  placeholder: string;
  maxLength: number;
  confirmLabel: string;
  loadingLabel: string;
  isPending: boolean;
  // 입력 검사. 문제가 없으면 null
  validate(reason: string): string | null;
  // 서버가 거절한 이유. 입력 오류가 있으면 입력 오류를 먼저 보여 준다.
  serverError: string | null;
  onCancel(): void;
  onSubmit(reason: string): void;
}

// 사유를 받아 처리하는 시트(계정 정지·인증 반려). 사유가 비었거나 너무 길면 서버에 보내지 않는다.
// 열 때마다 입력을 비우려면 부르는 쪽에서 열림 여부를 key로 준다.
export function ReasonSheet({
  open,
  title,
  description,
  label,
  placeholder,
  maxLength,
  confirmLabel,
  loadingLabel,
  isPending,
  validate,
  serverError,
  onCancel,
  onSubmit,
}: ReasonSheetProps) {
  const reasonId = useId();
  const errorId = useId();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const error = (touched ? validate(reason) : null) ?? serverError;

  const submit = () => {
    setTouched(true);
    if (validate(reason)) return;
    onSubmit(reason);
  };

  return (
    <BottomSheet
      open={open}
      title={title}
      description={description}
      onClose={onCancel}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="lg" fullWidth disabled={isPending} onClick={onCancel}>
            취소
          </Button>
          <Button variant="danger" size="lg" fullWidth loading={isPending} loadingLabel={loadingLabel} onClick={submit}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <label htmlFor={reasonId} className="mb-2 block pl-1 text-body-sm font-bold text-fg-strong">
        {label}
      </label>
      <textarea
        id={reasonId}
        rows={4}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="block w-full resize-none rounded-control bg-glass-input px-4 py-3 text-input leading-6 text-fg-strong ring-1 ring-inset ring-glass-edge placeholder:text-fg-disabled focus:outline-none focus:shadow-[var(--focus-ring)] focus:ring-border-focus"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      />
      <div className="mt-2 flex items-start justify-between gap-3">
        {error ? (
          <p id={errorId} role="alert" className="m-0 text-caption font-medium text-danger">
            {error}
          </p>
        ) : (
          <span />
        )}
        <span className="shrink-0 text-caption text-fg-subtle">
          {reason.length}/{maxLength}
        </span>
      </div>
    </BottomSheet>
  );
}
