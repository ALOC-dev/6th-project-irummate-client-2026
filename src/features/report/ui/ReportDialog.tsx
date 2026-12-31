import { useMutation } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';

import { isAppError } from '@shared/api';
import { AlertDialog, Icon, Toast } from '@shared/ui';

import { reportUser } from '../api/reportApi';
import { REPORT_REASON_MAX_LENGTH, REPORT_TITLES, toReportRequest, type ReportTarget } from '../model/report';

const DONE_COPY = {
  reported: '신고가 접수됐어요',
  blocked: '신고하고 차단했어요',
  'block-failed': '신고는 접수됐지만 차단하지 못했어요',
} as const;

interface ReportDialogProps {
  open: boolean;
  target: ReportTarget | null;
  onClose: () => void;
  /** 접수 안내의 자리. 하단 탭이 있는 화면은 above-nav, 채팅방은 above-input */
  toastPosition?: 'page' | 'above-nav' | 'above-input';
  /** 신고하면서 차단도 고를 수 있게 한다. 넘기지 않으면 선택 칸이 없다. */
  onBlock?: ((target: ReportTarget) => Promise<unknown>) | undefined;
  /** 신고와 차단을 모두 마쳤을 때 화면을 옮긴다. 넘기면 확인창 닫기와 안내도 이 함수가 맡는다. */
  onBlocked?: ((target: ReportTarget) => void) | undefined;
}

/** 신고 확인창. 모집 글·매칭 프로필·채팅 메시지가 함께 쓴다. 사유를 적어야 신고할 수 있다. */
export function ReportDialog({ open, target, onClose, toastPosition = 'page', onBlock, onBlocked }: ReportDialogProps) {
  const reasonId = useId();
  const errorId = useId();
  const [reason, setReason] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [done, setDone] = useState('');
  const [wasOpen, setWasOpen] = useState(open);
  const report = useMutation({
    mutationFn: async ({ to, text, block }: { to: ReportTarget; text: string; block: boolean }): Promise<keyof typeof DONE_COPY> => {
      await reportUser(to.userId, toReportRequest(to, text));
      if (!block || !onBlock) return 'reported';
      // 신고는 이미 접수됐으므로, 차단만 실패하면 신고까지 다시 보내지 않게 나눠 알린다.
      try {
        await onBlock(to);
        return 'blocked';
      } catch {
        return 'block-failed';
      }
    },
  });

  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  // 닫기는 뒤로가기라 open이 false로 바뀌기까지 시간이 걸린다. 그 사이에 다시 닫으면 뒤로가기가 두 번 일어난다.
  // 보내는 중에 닫은 뒤 응답이 오거나, 응답으로 닫히는 중(사라지는 애니메이션)에 바깥을 눌러도 한 번만 닫는다.
  const close = () => {
    if (!openRef.current) return;
    openRef.current = false;
    onClose();
  };

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setReason('');
      setAlsoBlock(false);
      report.reset();
    }
  }

  const submit = () => {
    if (!target || !reason.trim() || report.isPending) return;
    report.mutate({ to: target, text: reason, block: alsoBlock }, {
      onSuccess: (result) => {
        if (result === 'blocked' && onBlocked) {
          onBlocked(target);
          return;
        }
        close();
        setDone(DONE_COPY[result]);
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
        onCancel={close}
        onConfirm={submit}
      >
        <label htmlFor={reasonId} className="mb-2 block pl-4 text-body-sm font-bold text-fg-link">신고 사유</label>
        <textarea
          id={reasonId}
          rows={4}
          maxLength={REPORT_REASON_MAX_LENGTH}
          placeholder="어떤 점이 문제인지 적어 주세요"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="block w-full resize-none rounded-control bg-glass-input px-4 py-3 text-[16px] leading-6 text-fg-strong ring-1 ring-inset ring-glass-edge placeholder:text-fg-disabled focus:outline-none focus:shadow-[var(--focus-ring)] focus:ring-border-focus"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        {onBlock ? (
          <>
            <label className="mt-2 flex min-h-11 items-center gap-2.5 pl-1 text-body-sm font-semibold text-fg-strong">
              <input type="checkbox" className="peer sr-only" checked={alsoBlock} onChange={(event) => setAlsoBlock(event.target.checked)} />
              <span aria-hidden="true" className="flex size-5.5 shrink-0 items-center justify-center rounded-[7px] bg-[var(--color-white)] text-transparent ring-[1.5px] ring-inset ring-ink-300 peer-checked:bg-primary peer-checked:text-fg-on-brand peer-checked:ring-0 peer-focus-visible:shadow-[var(--focus-ring)]">
                <Icon name="check" className="size-3.5" />
              </span>
              이 사용자도 차단하기
            </label>
            {alsoBlock ? <p className="m-0 pl-9 text-caption text-fg-muted">매칭과 1:1 채팅이 끝나요. MY에서 풀 수 있어요</p> : null}
          </>
        ) : null}
        {error ? <p id={errorId} role="alert" className="m-0 mt-2 text-caption font-medium text-danger">{error}</p> : null}
      </AlertDialog>
      <Toast open={done !== ''} position={toastPosition} onDismiss={() => setDone('')}>{done}</Toast>
    </>
  );
}
