import { useRef, useState } from 'react';

import { paths } from '@app/router/paths';
import {
  AnnouncementForm,
  announcementRequestKey,
  announcementTargetLabel,
  newAnnouncementRequestId,
  publishFailureMessage,
  usePublishAnnouncement,
  type AnnouncementDraft,
} from '@features/admin';
import { useGoBack } from '@shared/lib';
import { AlertDialog, Icon, IconButton, PageHeader, Toast } from '@shared/ui';

import { useQueryOverlay } from '../useQueryOverlay';

// AD-10 공지 알림 발송. 쓰기 → 확인 창(?confirm=send) → 보내기. 보낸 공지 목록은 서버에 API가 없어 두지 않는다.
// requestId는 확인 창에서 처음 보낼 때 만들고, 같은 내용으로 다시 보내면 같은 값을 써서 두 번 나가지 않게 한다.
export default function AdminAnnouncementPage() {
  const goBack = useGoBack(paths.admin.home);
  const publish = usePublishAnnouncement();
  const confirm = useQueryOverlay('confirm');
  const [draft, setDraft] = useState<AnnouncementDraft | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const lastRequest = useRef<{ key: string; requestId: string } | null>(null);

  const review = (next: AnnouncementDraft) => {
    publish.reset();
    setDraft(next);
    confirm.open('send');
  };

  const send = () => {
    if (!draft) return;
    const key = announcementRequestKey(draft);
    if (lastRequest.current?.key !== key) lastRequest.current = { key, requestId: newAnnouncementRequestId() };
    publish.mutate(
      { requestId: lastRequest.current.requestId, ...draft },
      {
        onSuccess: () => {
          lastRequest.current = null;
          setDraft(null);
          setFormKey((current) => current + 1);
          confirm.close();
          setToast('공지를 보냈어요. 알림은 차례로 도착해요');
        },
      },
    );
  };

  return (
    <main className="min-h-dvh pb-[calc(2rem+var(--safe-area-bottom))]">
      <PageHeader
        title="공지 알림 발송"
        leading={
          <span className="lg:hidden">
            <IconButton label="뒤로" variant="glass" size="sm" onClick={goBack}>
              <Icon name="caret-left" className="size-5.5 text-fg-strong" />
            </IconButton>
          </span>
        }
      />
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-3">
        <p className="m-0 text-body-sm text-fg-muted">
          보낸 공지는 받은 사용자의 알림 목록에 들어가요. 보낸 뒤에는 되돌릴 수 없고, 보낸 목록은 여기서 볼 수 없어요.
        </p>
        <AnnouncementForm key={formKey} isPending={publish.isPending} onSubmit={review} />
      </div>
      <AlertDialog
        open={confirm.value === 'send' && draft !== null}
        title="공지를 보낼까요?"
        description={
          draft ? (
            <>
              <span className="block">{announcementTargetLabel(draft.target)}에게 보내요.</span>
              <span className="mt-2 block font-semibold text-fg-strong">{draft.title.trim()}</span>
              {publish.error ? (
                <span role="alert" className="mt-2 block font-medium text-danger">
                  {publishFailureMessage(publish.error)}
                </span>
              ) : null}
            </>
          ) : null
        }
        confirmLabel={publish.isError ? '다시 보내기' : '보내기'}
        loading={publish.isPending}
        onCancel={confirm.close}
        onConfirm={send}
      />
      <Toast open={toast !== null} onDismiss={() => setToast(null)}>
        {toast}
      </Toast>
    </main>
  );
}
