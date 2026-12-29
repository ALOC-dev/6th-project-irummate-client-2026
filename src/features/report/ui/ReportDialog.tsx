import { useMutation } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';

import { isAppError } from '@shared/api';
import { AlertDialog, Toast } from '@shared/ui';

import { reportUser } from '../api/reportApi';
import { REPORT_REASON_MAX_LENGTH, REPORT_TITLES, toReportRequest, type ReportTarget } from '../model/report';

interface ReportDialogProps {
  open: boolean;
  target: ReportTarget | null;
  onClose: () => void;
  /** 접수 안내의 자리. 하단 탭이 있는 화면은 above-nav */
  toastPosition?: 'page' | 'above-nav';
}

/** 신고 확인창. 모집 글·매칭 프로필·채팅 메시지가 함께 쓴다. 사유를 적어야 신고할 수 있다. */
export function ReportDialog({ open, target, onClose, toastPosition = 'page' }: ReportDialogProps) {
  const reasonId = useId();
  const errorId = useId();
  const [reason, setReason] = useState('');
  const [done, setDone] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  const report = useMutation({
    mutationFn: ({ to, text }: { to: ReportTarget; text: string }) => reportUser(to.userId, toReportRequest(to, text)),
  });

  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setReason('');
      report.reset();
    }
  }

  const submit = () => {
    if (!target || !reason.trim() || report.isPending) return;
    report.mutate({ to: target, text: reason }, {
      onSuccess: () => {
        // 보내는 중에 이미 닫았으면 다시 닫지 않는다(뒤로가기가 두 번 일어남).
        if (openRef.current) onClose();
        setDone(true);
      },
    });
  };

  // 10분 안 다시 신고(409)·1시간 10회 초과(429) 등은 서버 문구를 그대로 보인다.
  const error = report.isError
    ? isAppError(report.error) ? report.error.message : '신고를 접수하지 못했어요. 잠시 후 다시 시도해 주세요.'
    : null;

  return (
    <>
      <AlertDialog
        open={open && target !== null}
        title={target ? REPORT_TITLES[target.sourceType] : ''}
        description={target ? <p className="m-0 line-clamp-2">{target.preview}</p> : undefined}
        confirmLabel="신고하기"
        confirmVariant="danger"
        confirmDisabled={!reason.trim()}
        loading={report.isPending}
        onCancel={onClose}
        onConfirm={submit}
      >
        <label htmlFor={reasonId} className="mb-2 block text-body-sm font-semibold text-fg-body">신고 사유</label>
        <textarea
          id={reasonId}
          rows={4}
          maxLength={REPORT_REASON_MAX_LENGTH}
          placeholder="어떤 점이 문제인지 적어 주세요"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="block w-full resize-none rounded-control bg-glass-input px-4 py-3 text-[16px] leading-6 text-fg-strong ring-1 ring-inset ring-border-default placeholder:text-fg-subtle focus:outline-none focus:shadow-[var(--focus-ring)] focus:ring-border-focus"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        {error ? <p id={errorId} role="alert" className="m-0 mt-2 text-caption font-medium text-danger">{error}</p> : null}
      </AlertDialog>
      <Toast open={done} position={toastPosition} onDismiss={() => setDone(false)}>신고가 접수됐어요</Toast>
    </>
  );
}
