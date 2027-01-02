import { useId, useState } from 'react';

import { Button, ChoiceGroup, GlassCard, TextField } from '@shared/ui';

import {
  ADMIN_ANNOUNCEMENT_BODY_MAX_LENGTH,
  ADMIN_ANNOUNCEMENT_TITLE_MAX_LENGTH,
  type AdminAnnouncementAudience,
} from '../api/adminNotificationApi';
import { announcementErrors, type AnnouncementDraft } from '../model/adminAnnouncementForm';
import { AnnouncementRecipientPicker } from './AnnouncementRecipientPicker';

export interface AnnouncementFormProps {
  // 보내는 중에는 보내기 버튼을 막는다.
  isPending: boolean;
  // 입력 검사를 통과한 내용. 확인 창은 부르는 쪽이 연다.
  onSubmit(draft: AnnouncementDraft): void;
}

type Audience = AdminAnnouncementAudience['audience'];

const AUDIENCE_OPTIONS = [
  { value: 'ALL', label: '전체' },
  { value: 'SELECTED', label: '고른 사용자' },
] as const;

// AD-10 공지 알림 쓰기. 제목(100자)·내용(500자)·받는 사람(전체 또는 고른 사용자).
// 보낸 뒤 빈 칸으로 돌아가려면 부르는 쪽에서 key를 바꾼다.
export function AnnouncementForm({ isPending, onSubmit }: AnnouncementFormProps) {
  const bodyId = useId();
  const bodyHintId = useId();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<Audience>('ALL');
  const [recipientIds, setRecipientIds] = useState<string[]>([]);
  const [touched, setTouched] = useState(false);

  const target: AdminAnnouncementAudience = audience === 'ALL' ? { audience } : { audience, recipientIds };
  const draft: AnnouncementDraft = { title, body, target };
  const errors = touched ? announcementErrors(draft) : {};

  const submit = () => {
    setTouched(true);
    if (Object.keys(announcementErrors(draft)).length === 0) onSubmit(draft);
  };

  return (
    <div className="flex flex-col gap-5">
      <GlassCard className="flex flex-col gap-4">
        <TextField
          label="제목"
          maxLength={ADMIN_ANNOUNCEMENT_TITLE_MAX_LENGTH}
          value={title}
          errorMessage={errors.title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <div>
          <label htmlFor={bodyId} className="mb-2 block pl-1 text-body-sm font-bold text-fg-strong">
            내용
          </label>
          <textarea
            id={bodyId}
            rows={5}
            maxLength={ADMIN_ANNOUNCEMENT_BODY_MAX_LENGTH}
            aria-invalid={errors.body ? true : undefined}
            aria-describedby={bodyHintId}
            className="block w-full resize-none rounded-control bg-glass-input px-4 py-3 text-input leading-6 text-fg-strong ring-1 ring-inset ring-glass-edge placeholder:text-fg-disabled focus:outline-none focus:shadow-[var(--focus-ring)] focus:ring-border-focus"
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
          <p id={bodyHintId} className="m-0 mt-2 flex justify-between gap-3 px-1 text-caption">
            <span className="font-medium text-danger">{errors.body}</span>
            <span className="text-fg-subtle">
              {body.length}/{ADMIN_ANNOUNCEMENT_BODY_MAX_LENGTH}
            </span>
          </p>
        </div>
        <ChoiceGroup label="받는 사람" options={AUDIENCE_OPTIONS} value={audience} onChange={setAudience} />
      </GlassCard>
      {audience === 'SELECTED' ? (
        <AnnouncementRecipientPicker selectedIds={recipientIds} onChange={setRecipientIds} errorMessage={errors.recipients} />
      ) : null}
      <Button variant="primary" size="lg" fullWidth loading={isPending} loadingLabel="보내는 중" onClick={submit}>
        보내기
      </Button>
    </div>
  );
}
