import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';

import { paths } from '@app/router/paths';
import {
  AdminReportDetailCard,
  ReviewReportSheet,
  hideFailureMessage,
  hideableRecruitmentId,
  reviewFailureMessage,
  useAdminReport,
  useHideRecruitment,
  useReviewReport,
} from '@features/admin';
import { useGoBack } from '@shared/lib';
import { AlertDialog, Button, EmptyState, Icon, IconButton, PageHeader, SkeletonList, Toast } from '@shared/ui';

import { useQueryOverlay } from '../useQueryOverlay';

// AD-06 신고 상세와 처리. 처리 시트는 ?sheet=review, 모집글 숨김 확인은 ?confirm=hide로 연다.
// 처리해도 계정 정지는 되지 않으므로, 신고 대상의 사용자 상세(AD-03)로 가는 단추를 둔다.
// 넓은 화면에서 다른 신고로 바꾸면 같은 화면이 다시 쓰이므로, 신고마다 상태(오류·알림)를 새로 시작한다.
export default function AdminReportDetailPage() {
  const reportId = useParams().reportId ?? '';
  return <ReportDetail key={reportId} reportId={reportId} />;
}

function ReportDetail({ reportId }: { reportId: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const goBack = useGoBack(`${paths.admin.reports}${location.search}`);
  const reportQuery = useAdminReport(reportId);
  const review = useReviewReport(reportId);
  const hide = useHideRecruitment();
  const sheet = useQueryOverlay('sheet');
  const confirm = useQueryOverlay('confirm');
  const [toast, setToast] = useState<string | null>(null);
  const report = reportQuery.data;
  const recruitmentId = report ? hideableRecruitmentId(report) : null;

  const submitReview = (value: Parameters<typeof review.mutate>[0]) => {
    review.mutate(value, {
      onSuccess: () => {
        sheet.close();
        setToast('신고 처리 결과를 저장했어요');
      },
    });
  };

  const submitHide = () => {
    if (!recruitmentId) return;
    hide.mutate(recruitmentId, {
      onSuccess: () => {
        confirm.close();
        setToast('모집글을 숨겼어요');
      },
    });
  };

  return (
    <main className="min-h-dvh pb-[calc(2rem+var(--safe-area-bottom))]">
      <PageHeader
        title="신고 상세"
        titleSize="compact"
        leading={
          <span className="lg:hidden">
            <IconButton label="뒤로" variant="glass" size="sm" onClick={goBack}>
              <Icon name="caret-left" className="size-5.5 text-fg-strong" />
            </IconButton>
          </span>
        }
      />
      <div className="flex flex-col gap-4 px-4 pt-3">
        {reportQuery.isPending ? (
          <SkeletonList variant="card" count={1} label="신고를 불러오는 중" />
        ) : reportQuery.isError ? (
          <EmptyState
            tone="error"
            title="신고를 불러오지 못했어요"
            action={<Button variant="secondary" onClick={() => void reportQuery.refetch()}>다시 시도</Button>}
          />
        ) : (
          <>
            <AdminReportDetailCard report={reportQuery.data} />
            <Button variant="primary" size="lg" fullWidth onClick={() => sheet.open('review')}>
              {reportQuery.data.status === 'PENDING' ? '처리하기' : '처리 결과 바꾸기'}
            </Button>
            <Button variant="secondary" size="lg" fullWidth onClick={() => void navigate(paths.admin.user(reportQuery.data.reportedId))}>
              신고 대상 사용자 보기
            </Button>
            {recruitmentId ? (
              <Button variant="danger" size="lg" fullWidth onClick={() => confirm.open('hide')}>모집글 숨기기</Button>
            ) : null}
          </>
        )}
      </div>
      {/* 열 때마다 지금 처리 결과로 다시 채우도록 열림 여부를 key로 둔다. */}
      <ReviewReportSheet
        key={sheet.value === 'review' ? 'open' : 'closed'}
        open={sheet.value === 'review' && report !== undefined}
        report={report}
        isPending={review.isPending}
        serverError={review.error ? reviewFailureMessage(review.error) : null}
        onCancel={() => {
          review.reset();
          sheet.close();
        }}
        onSubmit={submitReview}
      />
      <AlertDialog
        open={confirm.value === 'hide' && recruitmentId !== null}
        title="모집글을 숨길까요?"
        description={hide.error ? hideFailureMessage(hide.error) : '숨기면 다른 사용자에게 글이 보이지 않고, 연결된 모집 채팅방이 닫혀요.'}
        confirmLabel="숨기기"
        loading={hide.isPending}
        onCancel={() => {
          hide.reset();
          confirm.close();
        }}
        onConfirm={submitHide}
      />
      <Toast open={toast !== null} onDismiss={() => setToast(null)}>{toast}</Toast>
    </main>
  );
}
