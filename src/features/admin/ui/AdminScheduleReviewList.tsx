import { externalBrowser } from '@shared/platform';
import { Button, GlassCard } from '@shared/ui';

import type { AdminScheduleReview } from '../api/adminDormitoryScheduleApi';
import { scheduleReviewRawText, scheduleReviewReasonLabel, scheduleReviewRows } from '../model/adminScheduleReview';

export interface AdminScheduleReviewListProps {
  reviews: readonly AdminScheduleReview[];
  // 처리 중인 검토 건 번호
  resolvingId: number | null;
  onResolve(review: AdminScheduleReview): void;
}

function ReviewSchedules({ schedules }: { schedules: unknown }) {
  const rows = scheduleReviewRows(schedules);
  if (!rows) {
    return (
      <pre className="m-0 max-h-48 overflow-auto rounded-xl bg-surface-sunken p-3 text-caption whitespace-pre-wrap text-fg-body">
        {scheduleReviewRawText(schedules)}
      </pre>
    );
  }
  if (rows.length === 0) return <p className="m-0 text-body-sm text-fg-muted">확인할 일정 후보가 없어요</p>;
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {rows.map((row, index) => (
        <li key={index} className="rounded-xl bg-surface-sunken px-3 py-2">
          <p className="m-0 text-body-sm font-semibold text-fg-strong">{row.title}</p>
          <p className="m-0 text-caption text-fg-muted">{[row.category, row.when, row.audience].filter(Boolean).join(' · ')}</p>
          {row.note ? <p className="m-0 mt-1 text-caption text-fg-body">{row.note}</p> : null}
          {row.evidence ? <p className="m-0 mt-1 text-caption text-fg-muted">근거: “{row.evidence}”</p> : null}
        </li>
      ))}
    </ul>
  );
}

// 원문 공지 열기. externalBrowser가 http·https 주소만 연다.
function NoticeLink({ url }: { url: string | null }) {
  if (!url) return null;
  return (
    <Button variant="secondary" size="sm" onClick={() => void externalBrowser.open(url).catch(() => undefined)}>
      원문 공지 보기
    </Button>
  );
}

// AD-08 일정 추출 검토 목록. 공지에서 자동으로 뽑았지만 사람이 확인해야 하는 건.
// 확인한 뒤 필요하면 일정 탭에서 직접 추가·수정하고, 여기서는 검토 완료로 목록에서 뺀다.
// 공지·추출 결과는 글자로만 보여 주고, 원문 공지는 http·https 주소일 때만 외부 브라우저로 연다.
export function AdminScheduleReviewList({ reviews, resolvingId, onResolve }: AdminScheduleReviewListProps) {
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {reviews.map((review) => (
        <li key={review.id}>
          <GlassCard className="flex flex-col gap-3">
            <div>
              <p className="m-0 text-caption font-semibold text-warning">{scheduleReviewReasonLabel(review.reason)}</p>
              <h3 className="m-0 mt-1 text-body font-bold text-fg-strong">{review.noticeTitle || '제목 없는 공지'}</h3>
            </div>
            <ReviewSchedules schedules={review.schedules} />
            <div className="flex flex-wrap gap-2">
              <NoticeLink url={review.noticeUrl} />
              <Button
                variant="primary"
                size="sm"
                loading={resolvingId === review.id}
                loadingLabel="처리하는 중"
                disabled={resolvingId !== null && resolvingId !== review.id}
                onClick={() => onResolve(review)}
              >
                검토 완료
              </Button>
            </div>
          </GlassCard>
        </li>
      ))}
    </ul>
  );
}
