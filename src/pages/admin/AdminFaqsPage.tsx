import { useState } from 'react';

import { paths } from '@app/router/paths';
import {
  AddFaqsSheet,
  AdminFaqList,
  activeFailureMessage,
  addFailureMessage,
  addResultMessage,
  seedResultMessage,
  useAddFaqs,
  useAdminFaqs,
  useChangeFaqActive,
  useSeedFaqs,
  type AdminFaq,
  type AdminFaqInput,
} from '@features/admin';
import { useGoBack } from '@shared/lib';
import { AlertDialog, Button, EmptyState, Icon, IconButton, PageHeader, SkeletonList, Toast } from '@shared/ui';

import { useQueryOverlay } from '../useQueryOverlay';

// AD-09 이룸봇 FAQ 관리. 분류별 목록과 켜기·끄기, 추가 시트(?sheet=add), 기본 FAQ 넣기 확인(?confirm=seed).
// 서버에 수정·삭제가 없어 틀린 FAQ는 끄고 새로 추가한다. 기본 FAQ 넣기는 FAQ가 하나도 없을 때만 된다.
export default function AdminFaqsPage() {
  const goBack = useGoBack(paths.admin.home);
  const faqsQuery = useAdminFaqs();
  const add = useAddFaqs();
  const seed = useSeedFaqs();
  const changeActive = useChangeFaqActive();
  const sheet = useQueryOverlay('sheet');
  const confirm = useQueryOverlay('confirm');
  const [toast, setToast] = useState<string | null>(null);
  const faqs = faqsQuery.data;
  const activeCount = faqs?.filter((faq) => faq.active).length ?? 0;

  const submitAdd = (input: AdminFaqInput[]) => {
    add.mutate(input, {
      onSuccess: (result) => {
        sheet.close();
        setToast(addResultMessage(result));
      },
    });
  };

  const submitSeed = () => {
    seed.mutate(undefined, {
      onSuccess: (added) => {
        confirm.close();
        setToast(seedResultMessage(added));
      },
    });
  };

  const toggle = (faq: AdminFaq, active: boolean) => {
    changeActive.mutate(
      { id: faq.id, active },
      { onError: (error) => setToast(activeFailureMessage(error)) },
    );
  };

  return (
    <main className="min-h-dvh pb-[calc(2rem+var(--safe-area-bottom))]">
      <PageHeader
        title="이룸봇 FAQ"
        subtitle={faqs ? `${faqs.length}개 · 켜짐 ${activeCount}개` : undefined}
        leading={
          <span className="lg:hidden">
            <IconButton label="뒤로" variant="glass" size="sm" onClick={goBack}>
              <Icon name="caret-left" className="size-5.5 text-fg-strong" />
            </IconButton>
          </span>
        }
        actions={
          <Button variant="primary" size="sm" onClick={() => sheet.open('add')}>
            FAQ 추가
          </Button>
        }
      />
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-3">
        <p className="m-0 text-body-sm text-fg-muted">
          FAQ는 고치거나 지울 수 없어요. 틀린 FAQ는 끄고 새로 추가해 주세요. 꺼진 FAQ는 이룸봇이 답에 쓰지 않아요.
        </p>
        {faqsQuery.isPending ? (
          <SkeletonList variant="row" count={5} label="FAQ를 불러오는 중" />
        ) : faqsQuery.isError ? (
          <EmptyState
            tone="error"
            title="FAQ를 불러오지 못했어요"
            action={<Button variant="secondary" onClick={() => void faqsQuery.refetch()}>다시 시도</Button>}
          />
        ) : faqsQuery.data.length === 0 ? (
          <EmptyState
            art="search"
            title="아직 FAQ가 없어요"
            description="서버에 들어 있는 기본 FAQ를 한 번에 넣을 수 있어요."
            action={<Button variant="secondary" onClick={() => confirm.open('seed')}>기본 FAQ 넣기</Button>}
          />
        ) : (
          <AdminFaqList
            faqs={faqsQuery.data}
            pendingId={changeActive.isPending ? (changeActive.variables?.id ?? null) : null}
            onActiveChange={toggle}
          />
        )}
      </div>
      {/* 열 때마다 빈 칸으로 시작하도록 열림 여부를 key로 둔다. */}
      <AddFaqsSheet
        key={sheet.value === 'add' ? 'open' : 'closed'}
        open={sheet.value === 'add'}
        isPending={add.isPending}
        serverError={add.error ? addFailureMessage(add.error) : null}
        onCancel={() => {
          add.reset();
          sheet.close();
        }}
        onSubmit={submitAdd}
      />
      <AlertDialog
        open={confirm.value === 'seed'}
        title="기본 FAQ를 넣을까요?"
        description={seed.error ? '넣지 못했어요. 잠시 후 다시 시도해 주세요' : '서버에 들어 있는 기본 FAQ를 모두 켠 채로 넣어요.'}
        confirmLabel="넣기"
        loading={seed.isPending}
        onCancel={() => {
          seed.reset();
          confirm.close();
        }}
        onConfirm={submitSeed}
      />
      <Toast open={toast !== null} onDismiss={() => setToast(null)}>{toast}</Toast>
    </main>
  );
}
