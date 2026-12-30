import { useState } from 'react';

import {
  AdminScheduleReviewList,
  resolveReviewFailureMessage,
  useResolveScheduleReview,
  useScheduleReviews,
  type AdminScheduleReview,
} from '@features/admin';
import { Button, EmptyState, SkeletonList } from '@shared/ui';

// AD-08 추출 검토 탭. 서버가 50건씩 주고 "더 보기"로 다음 쪽을 읽는다.
// 검토 완료는 목록에서 빼는 일만 한다. 일정 등록·수정은 일정 탭에서 직접 한다.
export function AdminScheduleReviewPanel({ onNotice }: { onNotice(message: string): void }) {
  const reviewsQuery = useScheduleReviews();
  const resolve = useResolveScheduleReview();
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const reviews = reviewsQuery.data?.pages.flat() ?? [];

  const submitResolve = (review: AdminScheduleReview) => {
    setResolvingId(review.id);
    resolve.mutate(review.id, {
      onSuccess: () => onNotice('검토 완료로 바꿨어요'),
      onError: (error) => onNotice(resolveReviewFailureMessage(error)),
      onSettled: () => setResolvingId(null),
    });
  };

  if (reviewsQuery.isPending) return <SkeletonList variant="card" count={2} label="검토할 일정을 불러오는 중" />;
  if (reviewsQuery.isError && reviews.length === 0) {
    return (
      <EmptyState
        tone="error"
        title="검토할 일정을 불러오지 못했어요"
        action={<Button variant="secondary" onClick={() => void reviewsQuery.refetch()}>다시 시도</Button>}
      />
    );
  }
  if (reviews.length === 0) return <EmptyState art="search" title="검토할 일정이 없어요" />;

  return (
    <>
      <p className="m-0 px-1 text-caption text-fg-muted">
        공지에서 자동으로 뽑았지만 확인이 필요한 일정이에요. 필요하면 일정 탭에서 직접 추가하거나 고친 뒤 검토 완료를 눌러 주세요.
      </p>
      <AdminScheduleReviewList reviews={reviews} resolvingId={resolvingId} onResolve={submitResolve} />
      {reviewsQuery.hasNextPage ? (
        <Button
          variant="secondary"
          fullWidth
          loading={reviewsQuery.isFetchingNextPage}
          loadingLabel="불러오는 중"
          onClick={() => void reviewsQuery.fetchNextPage()}
        >
          더 보기
        </Button>
      ) : null}
    </>
  );
}
