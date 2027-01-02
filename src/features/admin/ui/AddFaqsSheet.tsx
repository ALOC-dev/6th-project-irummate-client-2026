import { useId, useState } from 'react';

import { BottomSheet, Button, FilterChip, TextField } from '@shared/ui';

import {
  ADMIN_FAQ_ADD_MAX_COUNT,
  ADMIN_FAQ_ANSWER_MAX_LENGTH,
  ADMIN_FAQ_CATEGORIES,
  ADMIN_FAQ_QUESTION_MAX_LENGTH,
  type AdminFaqCategory,
  type AdminFaqInput,
} from '../api/adminFaqApi';
import { ADMIN_FAQ_CATEGORY_LABELS, faqInputErrors, newFaqSourceKey, type AdminFaqErrors } from '../model/adminFaqDisplay';

export interface AddFaqsSheetProps {
  open: boolean;
  isPending: boolean;
  serverError: string | null;
  onCancel(): void;
  onSubmit(faqs: AdminFaqInput[]): void;
}

interface FaqDraft extends Omit<AdminFaqInput, 'category'> {
  // 칸 번호. 키(sourceKey)는 고칠 수 있어 화면 key로 쓰지 않는다.
  id: number;
  category: AdminFaqCategory | null;
}

function draftErrors(draft: FaqDraft): AdminFaqErrors {
  const errors = faqInputErrors({ ...draft, category: draft.category ?? 'PAYMENT' });
  return draft.category ? errors : { ...errors, category: '분류를 골라 주세요' };
}

// AD-09 FAQ 추가 시트(?sheet=add). 한 번에 여러 개(최대 50개)를 넣는다. 칸마다 분류·질문·답변·키를 받는다.
// 키는 칸을 만들 때 정해 두어, 같은 요청을 다시 보내도 두 번 들어가지 않는다. 열 때마다 비우려면 부르는 쪽에서 열림 여부를 key로 준다.
export function AddFaqsSheet({ open, isPending, serverError, onCancel, onSubmit }: AddFaqsSheetProps) {
  const [created] = useState(() => new Date());
  const [count, setCount] = useState(1);
  const [drafts, setDrafts] = useState<FaqDraft[]>(() => [
    { id: 1, sourceKey: newFaqSourceKey(created, 1), category: null, question: '', answer: '' },
  ]);
  const [touched, setTouched] = useState(false);

  const update = (index: number, change: Partial<FaqDraft>) =>
    setDrafts((current) => current.map((draft, i) => (i === index ? { ...draft, ...change } : draft)));

  const addDraft = () => {
    const next = count + 1;
    setCount(next);
    setDrafts((current) => [
      ...current,
      { id: next, sourceKey: newFaqSourceKey(created, next), category: current.at(-1)?.category ?? null, question: '', answer: '' },
    ]);
  };

  const submit = () => {
    setTouched(true);
    if (drafts.some((draft) => Object.keys(draftErrors(draft)).length > 0)) return;
    onSubmit(drafts.map(({ sourceKey, category, question, answer }) => ({ sourceKey, category: category ?? 'PAYMENT', question, answer })));
  };

  return (
    <BottomSheet
      open={open}
      title="FAQ 추가"
      description="추가한 FAQ는 바로 켜져서 이룸봇이 답에 써요. 고치거나 지울 수 없으니 틀리면 끄고 새로 추가해 주세요."
      onClose={onCancel}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="lg" fullWidth disabled={isPending} onClick={onCancel}>
            취소
          </Button>
          <Button variant="primary" size="lg" fullWidth loading={isPending} loadingLabel="추가하는 중" onClick={submit}>
            {drafts.length > 1 ? `${drafts.length}개 추가하기` : '추가하기'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {serverError ? (
          <p role="alert" className="m-0 rounded-xl bg-danger-soft px-4 py-3 text-body-sm font-medium text-danger">
            {serverError}
          </p>
        ) : null}
        {drafts.map((draft, index) => (
          <FaqDraftFields
            key={draft.id}
            index={index}
            draft={draft}
            errors={touched ? draftErrors(draft) : {}}
            onChange={(change) => update(index, change)}
            onRemove={drafts.length > 1 ? () => setDrafts((current) => current.filter((_, i) => i !== index)) : undefined}
          />
        ))}
        {drafts.length < ADMIN_FAQ_ADD_MAX_COUNT ? (
          <Button variant="ghost" size="md" onClick={addDraft}>
            FAQ 하나 더
          </Button>
        ) : null}
      </div>
    </BottomSheet>
  );
}

interface FaqDraftFieldsProps {
  index: number;
  draft: FaqDraft;
  errors: AdminFaqErrors;
  onChange(change: Partial<FaqDraft>): void;
  onRemove?: () => void;
}

function FaqDraftFields({ index, draft, errors, onChange, onRemove }: FaqDraftFieldsProps) {
  const answerId = useId();
  const answerErrorId = useId();
  const number = index + 1;
  return (
    <fieldset aria-label={`FAQ ${number}`} className="m-0 flex flex-col gap-3 border-0 p-0">
      <legend className="flex w-full items-center justify-between pb-1 text-body-sm font-bold text-fg-strong">
        FAQ {number}
        {onRemove ? (
          <Button variant="ghost" size="sm" onClick={onRemove} aria-label={`FAQ ${number} 빼기`}>
            빼기
          </Button>
        ) : null}
      </legend>
      <div role="group" aria-label={`FAQ ${number} 분류`} className="flex flex-wrap gap-2">
        {ADMIN_FAQ_CATEGORIES.map((category) => (
          <FilterChip key={category} selected={draft.category === category} onClick={() => onChange({ category })}>
            {ADMIN_FAQ_CATEGORY_LABELS[category]}
          </FilterChip>
        ))}
      </div>
      {errors.category ? <p className="m-0 text-caption font-medium text-danger">{errors.category}</p> : null}
      <TextField
        label="질문"
        maxLength={ADMIN_FAQ_QUESTION_MAX_LENGTH}
        value={draft.question}
        errorMessage={errors.question}
        onChange={(event) => onChange({ question: event.target.value })}
      />
      <div>
        <label htmlFor={answerId} className="mb-2 block pl-1 text-body-sm font-bold text-fg-strong">
          답변
        </label>
        <textarea
          id={answerId}
          rows={4}
          maxLength={ADMIN_FAQ_ANSWER_MAX_LENGTH}
          aria-invalid={errors.answer ? true : undefined}
          aria-describedby={errors.answer ? answerErrorId : undefined}
          className="block w-full resize-none rounded-control bg-glass-input px-4 py-3 text-input leading-6 text-fg-strong ring-1 ring-inset ring-glass-edge placeholder:text-fg-disabled focus:outline-none focus:shadow-[var(--focus-ring)] focus:ring-border-focus"
          value={draft.answer}
          onChange={(event) => onChange({ answer: event.target.value })}
        />
        {errors.answer ? (
          <p id={answerErrorId} className="m-0 mt-2 text-caption font-medium text-danger">
            {errors.answer}
          </p>
        ) : null}
      </div>
      <TextField
        label="키"
        helperText="같은 FAQ를 두 번 넣지 않게 하는 이름이에요. 그대로 두어도 돼요"
        value={draft.sourceKey}
        errorMessage={errors.sourceKey}
        onChange={(event) => onChange({ sourceKey: event.target.value })}
      />
    </fieldset>
  );
}
