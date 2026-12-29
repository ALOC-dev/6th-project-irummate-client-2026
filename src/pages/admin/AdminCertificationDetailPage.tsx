import { useState } from 'react';
import { useLocation, useParams } from 'react-router';

import { paths } from '@app/router/paths';
import {
  AdminCertificationDetailCard,
  RejectCertificationSheet,
  certificationReviewFailure,
  useAdminCertification,
  useApproveCertification,
  useRejectCertification,
} from '@features/admin';
import { useGoBack } from '@shared/lib';
import { AlertDialog, Button, EmptyState, Icon, IconButton, PageHeader, SkeletonList, Toast } from '@shared/ui';

import { useQueryOverlay } from '../useQueryOverlay';

// AD-04 인증 상세와 승인·반려. 승인 확인은 ?confirm=approve, 반려 시트는 ?sheet=reject로 연다.
// 심사 대기 건에만 단추가 보인다. 다른 관리자가 먼저 처리했으면(409) 창을 닫고 최신 상태를 다시 불러온다.
// 넓은 화면에서 다른 요청으로 바꾸면 같은 화면이 다시 쓰이므로, 요청마다 상태(오류·알림)를 새로 시작한다.
export default function AdminCertificationDetailPage() {
  const certificationId = useParams().certificationId ?? '';
  return <CertificationDetail key={certificationId} certificationId={certificationId} />;
}

function CertificationDetail({ certificationId }: { certificationId: string }) {
  const location = useLocation();
  const goBack = useGoBack(`${paths.admin.certifications}${location.search}`);
  const detailQuery = useAdminCertification(certificationId);
  const approve = useApproveCertification(certificationId);
  const reject = useRejectCertification(certificationId);
  const sheet = useQueryOverlay('sheet');
  const confirm = useQueryOverlay('confirm');
  const [toast, setToast] = useState<string | null>(null);
  const [approveError, setApproveError] = useState<string | null>(null);
  const certification = detailQuery.data;
  const canReview = certification?.status === 'PENDING';
  const userName = certification?.realName || '이 사용자';

  const submitApprove = () => {
    if (!certification) return;
    setApproveError(null);
    approve.mutate(certification.version, {
      onSuccess: () => {
        confirm.close();
        setToast('인증을 승인했어요');
      },
      onError: (error) => {
        const failure = certificationReviewFailure(error, 'approve');
        if (!failure.stale) return setApproveError(failure.message);
        confirm.close();
        setToast(failure.message);
      },
    });
  };

  const submitReject = (comment: string) => {
    if (!certification) return;
    reject.mutate(
      { expectedVersion: certification.version, comment },
      {
        onSuccess: () => {
          sheet.close();
          setToast('인증을 반려했어요');
        },
        onError: (error) => {
          const failure = certificationReviewFailure(error, 'reject');
          if (!failure.stale) return;
          reject.reset();
          sheet.close();
          setToast(failure.message);
        },
      },
    );
  };

  return (
    <main className="min-h-dvh pb-[calc(2rem+var(--safe-area-bottom))]">
      <PageHeader
        title={certification?.realName || '인증 상세'}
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
        {detailQuery.isPending ? (
          <SkeletonList variant="card" count={1} label="인증 요청을 불러오는 중" />
        ) : detailQuery.isError ? (
          <EmptyState
            tone="error"
            title="인증 요청을 불러오지 못했어요"
            action={<Button variant="secondary" onClick={() => void detailQuery.refetch()}>다시 시도</Button>}
          />
        ) : (
          <>
            <AdminCertificationDetailCard
              certification={detailQuery.data}
              reloading={detailQuery.isFetching}
              onReloadImage={() => void detailQuery.refetch()}
            />
            {canReview ? (
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" size="lg" fullWidth onClick={() => sheet.open('reject')}>반려</Button>
                <Button variant="primary" size="lg" fullWidth onClick={() => confirm.open('approve')}>승인</Button>
              </div>
            ) : null}
          </>
        )}
      </div>
      {/* 열 때마다 사유 입력을 비우도록 열림 여부를 key로 둔다. */}
      <RejectCertificationSheet
        key={sheet.value === 'reject' ? 'open' : 'closed'}
        open={sheet.value === 'reject' && canReview}
        userName={userName}
        isPending={reject.isPending}
        serverError={reject.error ? certificationReviewFailure(reject.error, 'reject').message : null}
        onCancel={() => {
          reject.reset();
          sheet.close();
        }}
        onSubmit={submitReject}
      />
      <AlertDialog
        open={confirm.value === 'approve' && canReview}
        title={`${userName} 인증을 승인할까요?`}
        description={approveError ?? '승인하면 이 사용자는 이번 학기 동안 기숙사 인증이 필요한 기능을 쓸 수 있어요.'}
        confirmLabel="승인하기"
        loading={approve.isPending}
        onCancel={() => {
          setApproveError(null);
          confirm.close();
        }}
        onConfirm={submitApprove}
      />
      <Toast open={toast !== null} onDismiss={() => setToast(null)}>{toast}</Toast>
    </main>
  );
}
