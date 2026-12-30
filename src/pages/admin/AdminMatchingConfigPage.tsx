import { useState } from 'react';

import { paths } from '@app/router/paths';
import {
  EMPTY_MATCHING_CONFIG,
  MatchingConfigForm,
  formatMatchDate,
  matchingConfigFailureMessage,
  useMatchingConfig,
  useSetMatchingConfig,
  type AdminMatchingConfig,
} from '@features/admin';
import { useGoBack } from '@shared/lib';
import { AlertDialog, Button, EmptyState, Icon, IconButton, PageHeader, SkeletonList, Toast } from '@shared/ui';

import { useQueryOverlay } from '../useQueryOverlay';

// AD-07 설문·매칭 일정 설정. 저장하면 사용자 화면의 기간이 바로 바뀌므로 확인 창(?confirm=save)을 거친다.
export default function AdminMatchingConfigPage() {
  const goBack = useGoBack(paths.admin.home);
  const configQuery = useMatchingConfig();
  const save = useSetMatchingConfig();
  const confirm = useQueryOverlay('confirm');
  // 확인 창에 보여 주고 저장할 값. 확인 창을 거치는 동안 입력 칸 값을 들고 있는다.
  const [pending, setPending] = useState<AdminMatchingConfig | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const current = configQuery.data ?? null;

  const askSave = (config: AdminMatchingConfig) => {
    save.reset();
    setPending(config);
    confirm.open('save');
  };

  const submitSave = () => {
    if (!pending) return;
    save.mutate(pending, {
      onSuccess: () => {
        confirm.close();
        setToast('매칭 일정을 저장했어요');
      },
    });
  };

  return (
    <main className="min-h-dvh pb-[calc(2rem+var(--safe-area-bottom))]">
      <PageHeader
        title="매칭 일정"
        subtitle="룸메이트 설문·매칭 기간"
        leading={
          <span className="lg:hidden">
            <IconButton label="뒤로" variant="glass" size="sm" onClick={goBack}>
              <Icon name="caret-left" className="size-5.5 text-fg-strong" />
            </IconButton>
          </span>
        }
      />
      <div className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-3">
        {configQuery.isPending ? (
          <SkeletonList variant="card" count={1} label="매칭 일정을 불러오는 중" />
        ) : configQuery.isError ? (
          <EmptyState
            tone="error"
            title="매칭 일정을 불러오지 못했어요"
            action={<Button variant="secondary" onClick={() => void configQuery.refetch()}>다시 시도</Button>}
          />
        ) : (
          <>
            {current ? null : (
              <p role="status" className="m-0 rounded-xl bg-warning-soft px-4 py-3 text-body-sm text-fg-strong">
                아직 정한 일정이 없어요. 일정을 정하기 전에는 사용자가 설문·매칭을 할 수 없어요.
              </p>
            )}
            {/* 서버 값이 바뀌면 입력 칸을 새 값으로 다시 채운다. */}
            <MatchingConfigForm
              key={current ? Object.values(current).join('|') : 'unset'}
              initial={current ?? EMPTY_MATCHING_CONFIG}
              disabled={save.isPending}
              onSubmit={askSave}
            />
          </>
        )}
      </div>
      <AlertDialog
        open={confirm.value === 'save' && pending !== null}
        title="매칭 일정을 바꿀까요?"
        description={
          save.error
            ? matchingConfigFailureMessage(save.error)
            : pending
              ? `설문 ${formatMatchDate(pending.surveyStartDate)}, 매칭 ${formatMatchDate(pending.matchStartDate)} ~ ${formatMatchDate(pending.matchEndDate)}. 저장하면 사용자 화면의 기간이 바로 바뀌어요.`
              : undefined
        }
        confirmLabel="저장하기"
        loading={save.isPending}
        onCancel={() => {
          save.reset();
          confirm.close();
        }}
        onConfirm={submitSave}
      />
      <Toast open={toast !== null} onDismiss={() => setToast(null)}>{toast}</Toast>
    </main>
  );
}
