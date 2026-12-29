import { useId, useState } from 'react';

import { BottomSheet, Button } from '@shared/ui';

import { ADMIN_BAN_REASON_MAX_LENGTH } from '../api/adminUserApi';
import { banReasonError } from '../model/adminUserDisplay';

export interface BanUserSheetProps {
  open: boolean;
  userName: string;
  isPending: boolean;
  // 서버가 거절한 이유(예: 탈퇴한 계정). 사유 입력 오류보다 먼저 보이지 않게 따로 받는다.
  serverError: string | null;
  onCancel(): void;
  onSubmit(reason: string): void;
}

// AD-03 계정 정지 시트(?sheet=ban). 사유만 받는다: 서버는 정지 기간을 받지 않고, 해제는 관리자가 직접 한다.
export function BanUserSheet({ open, userName, isPending, serverError, onCancel, onSubmit }: BanUserSheetProps) {
  const reasonId = useId();
  const errorId = useId();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const inputError = touched ? banReasonError(reason) : null;
  const error = inputError ?? serverError;

  const submit = () => {
    setTouched(true);
    if (banReasonError(reason)) return;
    onSubmit(reason);
  };

  return (
    <BottomSheet
      open={open}
      title={`${userName} 계정을 정지할까요?`}
      description="정지하면 이 사용자는 앱을 쓸 수 없어요. 해제할 때까지 계속 정지돼요."
      onClose={onCancel}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="lg" fullWidth disabled={isPending} onClick={onCancel}>
            취소
          </Button>
          <Button variant="danger" size="lg" fullWidth loading={isPending} loadingLabel="정지하는 중" onClick={submit}>
            정지하기
          </Button>
        </div>
      }
    >
      <label htmlFor={reasonId} className="mb-2 block pl-1 text-body-sm font-bold text-fg-strong">
        정지 사유
      </label>
      <textarea
        id={reasonId}
        rows={4}
        maxLength={ADMIN_BAN_REASON_MAX_LENGTH}
        placeholder="관리 기록으로 남아요"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="block w-full resize-none rounded-control bg-glass-input px-4 py-3 text-body leading-6 text-fg-strong ring-1 ring-inset ring-glass-edge placeholder:text-fg-disabled focus:outline-none focus:shadow-[var(--focus-ring)] focus:ring-border-focus"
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
          {reason.length}/{ADMIN_BAN_REASON_MAX_LENGTH}
        </span>
      </div>
    </BottomSheet>
  );
}
