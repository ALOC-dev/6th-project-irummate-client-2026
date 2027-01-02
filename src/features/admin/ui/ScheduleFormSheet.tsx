import { useId, useState } from 'react';

import { BottomSheet, Button, FilterChip, Switch, TextField } from '@shared/ui';

import {
  ADMIN_DORMITORY_SCHEDULE_CATEGORIES,
  ADMIN_SCHEDULE_AUDIENCE_MAX_LENGTH,
  ADMIN_SCHEDULE_DESCRIPTION_MAX_LENGTH,
  ADMIN_SCHEDULE_TITLE_MAX_LENGTH,
  type AdminDormitorySchedule,
  type AdminDormitoryScheduleInput,
} from '../api/adminDormitoryScheduleApi';
import {
  ADMIN_SCHEDULE_CATEGORY_LABELS,
  EMPTY_SCHEDULE_DRAFT,
  draftFromSchedule,
  scheduleDraftErrors,
  scheduleInputFromDraft,
  schedulePatchFrom,
  withAllDay,
  type ScheduleDraft,
} from '../model/adminScheduleForm';

export interface ScheduleFormSheetProps {
  open: boolean;
  // 고칠 일정. 없으면 새 일정
  schedule?: AdminDormitorySchedule;
  isPending: boolean;
  serverError: string | null;
  onCancel(): void;
  // 입력 검사를 통과한 값만 넘긴다. 수정이면 바뀐 항목만 보내는 일은 부르는 쪽이 schedulePatchFrom으로 한다.
  onSubmit(input: AdminDormitoryScheduleInput): void;
  // 수정일 때만 보인다.
  onDelete?(): void;
}

const TEXTAREA =
  'block w-full resize-none rounded-control bg-glass-input px-4 py-3 text-input leading-6 text-fg-strong ring-1 ring-inset ring-glass-edge placeholder:text-fg-disabled focus:outline-none focus:shadow-[var(--focus-ring)] focus:ring-border-focus';

// AD-08 일정 추가(?sheet=new)·수정(?sheet=<id>) 시트. 한국 시간 기준.
// 종일 일정은 마지막 날을 받는다(그날 포함, 비우면 하루). 저장을 한 번 누른 뒤부터 칸마다 오류를 보여 준다.
// 열 때마다 처음 값으로 시작하려면 부르는 쪽에서 열림 여부와 일정 번호를 key로 준다.
export function ScheduleFormSheet({ open, schedule, isPending, serverError, onCancel, onSubmit, onDelete }: ScheduleFormSheetProps) {
  const descriptionId = useId();
  const descriptionErrorId = useId();
  const [draft, setDraft] = useState<ScheduleDraft>(() => (schedule ? draftFromSchedule(schedule) : EMPTY_SCHEDULE_DRAFT));
  const [touched, setTouched] = useState(false);
  const errors = touched ? scheduleDraftErrors(draft) : {};
  const valid = Object.keys(scheduleDraftErrors(draft)).length === 0;
  const unchanged =
    schedule !== undefined && valid && Object.keys(schedulePatchFrom(schedule, scheduleInputFromDraft(draft))).length === 0;
  const change = (next: Partial<ScheduleDraft>) => setDraft((current) => ({ ...current, ...next }));

  const submit = () => {
    setTouched(true);
    if (!valid) return;
    onSubmit(scheduleInputFromDraft(draft));
  };

  return (
    <BottomSheet
      open={open}
      title={schedule ? '일정 고치기' : '일정 추가'}
      description="한국 시간 기준이에요. 저장하면 사용자 달력에 바로 보여요."
      onClose={onCancel}
      footer={
        <div className="flex flex-col gap-2">
          {serverError ? (
            <p role="alert" className="m-0 text-caption font-medium text-danger">
              {serverError}
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" size="lg" fullWidth disabled={isPending} onClick={onCancel}>
              취소
            </Button>
            <Button
              variant="primary"
              size="lg"
              fullWidth
              loading={isPending}
              loadingLabel="저장하는 중"
              disabled={unchanged}
              onClick={submit}
            >
              저장하기
            </Button>
          </div>
          {onDelete ? (
            <Button variant="ghost" fullWidth disabled={isPending} onClick={onDelete}>
              이 일정 지우기
            </Button>
          ) : null}
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {schedule?.sourceType === 'AI' ? (
          <p className="m-0 rounded-xl bg-info-soft px-4 py-3 text-body-sm text-fg-strong">공지에서 자동 등록한 일정이에요.</p>
        ) : null}
        <TextField
          label="제목"
          maxLength={ADMIN_SCHEDULE_TITLE_MAX_LENGTH}
          value={draft.title}
          errorMessage={errors.title}
          onChange={(event) => change({ title: event.target.value })}
        />
        <div>
          <p className="m-0 mb-2 pl-1 text-body-sm font-bold text-fg-strong">종류</p>
          <div role="group" aria-label="종류" className="flex flex-wrap gap-2">
            {ADMIN_DORMITORY_SCHEDULE_CATEGORIES.map((category) => (
              <FilterChip key={category} selected={draft.category === category} onClick={() => change({ category })}>
                {ADMIN_SCHEDULE_CATEGORY_LABELS[category]}
              </FilterChip>
            ))}
          </div>
          {errors.category ? <p className="m-0 mt-2 text-caption font-medium text-danger">{errors.category}</p> : null}
        </div>
        <div className="flex items-center justify-between pl-1">
          <span className="text-body-sm font-bold text-fg-strong">하루 종일</span>
          <Switch label="하루 종일" checked={draft.allDay} onCheckedChange={(allDay) => setDraft((current) => withAllDay(current, allDay))} />
        </div>
        <TextField
          key={draft.allDay ? 'start-date' : 'start-time'}
          label={draft.allDay ? '시작일' : '시작 시각'}
          type={draft.allDay ? 'date' : 'datetime-local'}
          step={draft.allDay ? undefined : 60}
          value={draft.start}
          errorMessage={errors.start}
          onChange={(event) => change({ start: event.target.value })}
        />
        <TextField
          key={draft.allDay ? 'end-date' : 'end-time'}
          label={draft.allDay ? '마지막 날 (선택)' : '종료 시각 (선택)'}
          type={draft.allDay ? 'date' : 'datetime-local'}
          step={draft.allDay ? undefined : 60}
          helperText={draft.allDay ? '비우면 시작일 하루예요' : undefined}
          value={draft.end}
          errorMessage={errors.end}
          onChange={(event) => change({ end: event.target.value })}
        />
        <TextField
          label="대상 (선택)"
          placeholder="예: 각 생활관 1층"
          maxLength={ADMIN_SCHEDULE_AUDIENCE_MAX_LENGTH}
          value={draft.audience}
          errorMessage={errors.audience}
          onChange={(event) => change({ audience: event.target.value })}
        />
        <div>
          <label htmlFor={descriptionId} className="mb-2 block pl-1 text-body-sm font-bold text-fg-strong">
            설명 (선택)
          </label>
          <textarea
            id={descriptionId}
            rows={3}
            maxLength={ADMIN_SCHEDULE_DESCRIPTION_MAX_LENGTH}
            aria-invalid={errors.description ? true : undefined}
            aria-describedby={errors.description ? descriptionErrorId : undefined}
            className={TEXTAREA}
            value={draft.description}
            onChange={(event) => change({ description: event.target.value })}
          />
          {errors.description ? (
            <p id={descriptionErrorId} className="m-0 mt-2 text-caption font-medium text-danger">
              {errors.description}
            </p>
          ) : null}
        </div>
      </div>
    </BottomSheet>
  );
}
