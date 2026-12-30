import { useState } from 'react';

import { paths } from '@app/router/paths';
import { seedOf, useGoBack } from '@shared/lib';
import { AlertDialog, Avatar, Button, EmptyState, GlassCard, Icon, IconButton, PageHeader, Skeleton, Toast } from '@shared/ui';

import { useBlockedUsers, useUnblockUser } from '../hooks/useBlocks';
import { toBlockedUser, type BlockedUser } from '../model/block';

const WITHDRAWN = '탈퇴한 사용자';
const ROW = 'flex min-h-17 items-center gap-3 py-3';
const SKELETON_WIDTHS = ['w-23', 'w-32', 'w-26', 'w-19'];

function Loading() {
  return (
    <GlassCard padding="none" className="divide-y divide-border-subtle px-4 py-1">
      <span role="status" className="sr-only">차단한 사용자를 불러오는 중이에요</span>
      {SKELETON_WIDTHS.map((width) => (
        <div key={width} className={ROW}>
          <Skeleton className="size-11 shrink-0 rounded-avatar" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className={`h-4 ${width}`} />
            <Skeleton className="h-3 w-10" />
          </div>
          <Skeleton className="h-9 w-14" />
        </div>
      ))}
    </GlassCard>
  );
}

/** MY > 차단한 사용자 */
export function BlockedUsersView({ now: nowProp }: { now?: Date }) {
  const goBack = useGoBack(paths.my);
  const [now] = useState(() => nowProp ?? new Date());
  const blocks = useBlockedUsers();
  const unblock = useUnblockUser();
  const [target, setTarget] = useState<BlockedUser | null>(null);
  const [asking, setAsking] = useState(false);
  const [toast, setToast] = useState('');
  const users = (blocks.data ?? []).map((user) => toBlockedUser(user, now));

  const confirm = () => {
    if (!target || unblock.isPending) return;
    unblock.mutate(target.userId, {
      onSuccess: () => setToast('차단을 풀었어요'),
      onError: () => setToast('차단을 풀지 못했어요. 다시 시도해 주세요'),
      onSettled: () => setAsking(false),
    });
  };

  return (
    <main className="min-h-dvh pb-[calc(2rem+var(--safe-area-bottom))]">
      <h2 className="sr-only">MY-06 차단한 사용자</h2>
      <PageHeader
        title="차단한 사용자"
        titleSize="compact"
        align="center"
        leading={(
          <IconButton label="뒤로" size="sm" onClick={goBack}>
            <Icon name="caret-left" className="size-5.5 text-fg-strong" />
          </IconButton>
        )}
      />
      <div className="mx-auto w-full max-w-[480px] px-5 pt-4">
        {blocks.isPending ? <Loading /> : blocks.isError ? (
          <div className="flex min-h-[60dvh] items-center justify-center">
            <EmptyState
              tone="error"
              title="불러오지 못했어요"
              description="잠시 후 다시 시도해 주세요"
              action={<Button onClick={() => void blocks.refetch()}>다시 시도</Button>}
            />
          </div>
        ) : users.length === 0 ? (
          <div className="flex min-h-[60dvh] items-center justify-center">
            <EmptyState art="block" title="차단한 사용자가 없어요" description="채팅·매이트·매칭에서 차단할 수 있어요" />
          </div>
        ) : (
          <GlassCard padding="none" className="px-4 py-1">
            <ul className="m-0 list-none divide-y divide-border-subtle p-0">
              {users.map((user) => (
                <li key={user.userId} className={ROW}>
                  {user.name === null
                    ? <Avatar tone="gray" size={44} decorative />
                    : <Avatar name={user.name} seed={seedOf(user.userId)} size={44} decorative />}
                  <span className="min-w-0 flex-1">
                    <span className={['block truncate text-body font-semibold', user.name === null ? 'text-fg-subtle' : 'text-fg-strong'].join(' ')}>
                      {user.name ?? WITHDRAWN}
                    </span>
                    <span className="mt-0.5 block text-caption text-fg-muted">{user.blockedOn}</span>
                  </span>
                  <button
                    type="button"
                    aria-label={`${user.name ?? WITHDRAWN} 차단 해제`}
                    className="relative h-9 shrink-0 rounded-pill bg-primary-soft px-4 text-body-sm font-semibold text-fg-link transition-colors after:absolute after:-inset-1 active:bg-primary-soft-hover focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
                    onClick={() => {
                      setTarget(user);
                      setAsking(true);
                    }}
                  >
                    해제
                  </button>
                </li>
              ))}
            </ul>
          </GlassCard>
        )}
      </div>
      <AlertDialog
        open={asking}
        title={target?.name ? `${target.name} 님의 차단을 풀까요?` : '이 사용자의 차단을 풀까요?'}
        description={target?.name ? `${target.name} 님의 모집 글이 다시 보여요` : undefined}
        confirmLabel="해제하기"
        loading={unblock.isPending}
        onCancel={() => setAsking(false)}
        onConfirm={confirm}
      />
      <Toast open={Boolean(toast)} onDismiss={() => setToast('')}>{toast}</Toast>
    </main>
  );
}
