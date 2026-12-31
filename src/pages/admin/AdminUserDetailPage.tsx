import { useState } from 'react';
import { useLocation, useParams } from 'react-router';

import { paths } from '@app/router/paths';
import {
  AdminUserDetailCard,
  BanUserSheet,
  banFailureMessage,
  useAdminUser,
  useBanUser,
  useUnbanUser,
} from '@features/admin';
import { useSession } from '@features/auth';
import { useGoBack } from '@shared/lib';
import { AlertDialog, Button, EmptyState, Icon, IconButton, PageHeader, SkeletonList, Toast } from '@shared/ui';

import { useQueryOverlay } from '../useQueryOverlay';

// AD-03 사용자 상세와 계정 정지·해제. 정지 시트는 ?sheet=ban, 해제 확인은 ?confirm=unban으로 연다.
// 정지 단추는 이용 중인 다른 사용자에게만, 해제 단추는 정지된 사용자에게만 보인다(서버: 자기 자신 400, 탈퇴 계정 403).
// 넓은 화면에서 다른 사용자로 바꾸면 같은 화면이 다시 쓰이므로, 사용자마다 상태(정지 오류·알림)를 새로 시작한다.
export default function AdminUserDetailPage() {
  const userId = useParams().userId ?? '';
  return <UserDetail key={userId} userId={userId} />;
}

function UserDetail({ userId }: { userId: string }) {
  const location = useLocation();
  const { user: me } = useSession();
  const goBack = useGoBack(`${paths.admin.users}${location.search}`);
  const userQuery = useAdminUser(userId);
  const ban = useBanUser(userId);
  const unban = useUnbanUser(userId);
  const sheet = useQueryOverlay('sheet');
  const confirm = useQueryOverlay('confirm');
  const [toast, setToast] = useState<string | null>(null);
  const [unbanError, setUnbanError] = useState<string | null>(null);
  const user = userQuery.data;
  const canBan = user?.status === 'ACTIVE' && user.userId !== me?.id;
  const canUnban = user?.status === 'BANNED';

  const submitBan = (reason: string) => {
    ban.mutate(reason, {
      onSuccess: () => {
        sheet.close();
        setToast('계정을 정지했어요');
      },
    });
  };

  const submitUnban = () => {
    setUnbanError(null);
    unban.mutate(undefined, {
      onSuccess: () => {
        confirm.close();
        setToast('정지를 해제했어요');
      },
      onError: (error) => setUnbanError(banFailureMessage(error, 'unban')),
    });
  };

  return (
    <main className="min-h-dvh pb-[calc(2rem+var(--safe-area-bottom))]">
      <PageHeader
        title={user?.realName || '사용자 상세'}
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
        {userQuery.isPending ? (
          <SkeletonList variant="card" count={1} label="사용자 정보를 불러오는 중" />
        ) : userQuery.isError ? (
          <EmptyState
            tone="error"
            title="사용자 정보를 불러오지 못했어요"
            action={<Button variant="secondary" onClick={() => void userQuery.refetch()}>다시 시도</Button>}
          />
        ) : (
          <>
            <AdminUserDetailCard user={userQuery.data} />
            {canBan ? (
              <Button variant="danger" size="lg" fullWidth onClick={() => sheet.open('ban')}>계정 정지</Button>
            ) : null}
            {canUnban ? (
              <Button variant="secondary" size="lg" fullWidth onClick={() => confirm.open('unban')}>정지 해제</Button>
            ) : null}
            {userQuery.data.status === 'WITHDRAWN' ? (
              <p className="m-0 text-center text-body-sm text-fg-muted">탈퇴한 계정은 정지하거나 해제할 수 없어요</p>
            ) : null}
          </>
        )}
      </div>
      {/* 열 때마다 사유 입력을 비우도록 열림 여부를 key로 둔다. */}
      <BanUserSheet
        key={sheet.value === 'ban' ? 'open' : 'closed'}
        open={sheet.value === 'ban' && canBan}
        userName={user?.realName || '이 사용자'}
        isPending={ban.isPending}
        serverError={ban.error ? banFailureMessage(ban.error, 'ban') : null}
        onCancel={() => {
          ban.reset();
          sheet.close();
        }}
        onSubmit={submitBan}
      />
      <AlertDialog
        open={confirm.value === 'unban' && canUnban}
        title="정지를 해제할까요?"
        description={unbanError ?? '해제하면 이 사용자는 바로 앱을 다시 쓸 수 있어요.'}
        confirmLabel="해제하기"
        loading={unban.isPending}
        onCancel={() => {
          setUnbanError(null);
          confirm.close();
        }}
        onConfirm={submitUnban}
      />
      <Toast open={toast !== null} onDismiss={() => setToast(null)}>{toast}</Toast>
    </main>
  );
}
