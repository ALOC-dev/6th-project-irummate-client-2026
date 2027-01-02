import { useId, useState } from 'react';

import { BottomSheet, Button, ChoiceGroup } from '@shared/ui';

import { ADMIN_REPORT_NOTE_MAX_LENGTH, type AdminReport, type AdminReportReviewStatus } from '../api/adminReportApi';
import { ADMIN_REPORT_REVIEW_OPTIONS, ADMIN_REPORT_STATUS_LABELS, reportNoteError } from '../model/adminReportDisplay';

export interface ReviewReportSheetProps {
  open: boolean;
  report: AdminReport | undefined;
  isPending: boolean;
  serverError: string | null;
  onCancel(): void;
  onSubmit(value: { status: AdminReportReviewStatus; note: string }): void;
}

const OPTIONS = ADMIN_REPORT_REVIEW_OPTIONS.map((option) => ({
  value: option.value,
  label: ADMIN_REPORT_STATUS_LABELS[option.value],
  description: option.description,
}));

// AD-06 신고 처리 시트(?sheet=review). 처리 결과(필수)와 관리자 메모(선택, 500자)를 받는다.
// 이미 처리한 신고는 지금 결과·메모를 채워 연다(서버가 덮어쓴다). 메모를 비우면 지워진다.
// 처리해도 계정 정지는 되지 않는다. 정지는 신고 대상의 사용자 상세에서 한다.
// 열 때마다 처음 값으로 시작하려면 부르는 쪽에서 열림 여부를 key로 준다.
export function ReviewReportSheet({ open, report, isPending, serverError, onCancel, onSubmit }: ReviewReportSheetProps) {
  const noteId = useId();
  const errorId = useId();
  const [status, setStatus] = useState<AdminReportReviewStatus | null>(
    report && report.status !== 'PENDING' ? report.status : null,
  );
  const [note, setNote] = useState(report?.adminNote ?? '');
  const [touched, setTouched] = useState(false);
  const statusError = touched && !status ? '처리 결과를 골라 주세요' : undefined;
  const noteError = reportNoteError(note) ?? serverError;

  const submit = () => {
    setTouched(true);
    if (!status || reportNoteError(note)) return;
    onSubmit({ status, note });
  };

  return (
    <BottomSheet
      open={open}
      title="신고를 처리할까요?"
      description="처리해도 계정은 정지되지 않아요. 정지는 신고 대상의 사용자 상세에서 해요."
      onClose={onCancel}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="lg" fullWidth disabled={isPending} onClick={onCancel}>
            취소
          </Button>
          <Button variant="primary" size="lg" fullWidth loading={isPending} loadingLabel="저장하는 중" onClick={submit}>
            저장하기
          </Button>
        </div>
      }
    >
      <ChoiceGroup
        label="처리 결과"
        layout="column"
        options={OPTIONS}
        value={status}
        onChange={setStatus}
        errorMessage={statusError}
        required
      />
      <label htmlFor={noteId} className="mt-4 mb-2 block pl-1 text-body-sm font-bold text-fg-strong">
        관리자 메모 (선택)
      </label>
      <textarea
        id={noteId}
        rows={3}
        maxLength={ADMIN_REPORT_NOTE_MAX_LENGTH}
        placeholder="관리 기록으로 남아요"
        aria-invalid={noteError ? true : undefined}
        aria-describedby={noteError ? errorId : undefined}
        className="block w-full resize-none rounded-control bg-glass-input px-4 py-3 text-input leading-6 text-fg-strong ring-1 ring-inset ring-glass-edge placeholder:text-fg-disabled focus:outline-none focus:shadow-[var(--focus-ring)] focus:ring-border-focus"
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <div className="mt-2 flex items-start justify-between gap-3">
        {noteError ? (
          <p id={errorId} role="alert" className="m-0 text-caption font-medium text-danger">
            {noteError}
          </p>
        ) : (
          <span />
        )}
        <span className="shrink-0 text-caption text-fg-subtle">
          {note.length}/{ADMIN_REPORT_NOTE_MAX_LENGTH}
        </span>
      </div>
    </BottomSheet>
  );
}
