import { useEffect, useState, type FormEvent } from 'react';

import { attachLiquidGlass, usePresence } from '@shared/lib';
import { Button, FilterChip, TextField } from '@shared/ui';

import {
  mateCategories,
  mateCategoryLabels,
  type MateCategory,
  type MatePostDraft,
} from '../model/types';
import { DateTimeField } from './DateTimeField';
import { MateCategoryIcon } from './MateCategoryIcon';
import { MateIcon } from './MateIcon';

const refract = (element: HTMLElement | null) => (element ? attachLiquidGlass(element, { radius: 32, afterMotion: true }) : undefined);

const INITIAL_DRAFT: MatePostDraft = {
  category: 'MEAL',
  title: '',
  content: '',
  place: '',
  activityAt: '',
  deadlineAt: '',
  maxParticipants: 1,
  estimatedFee: '',
};

interface MateComposeOverlayProps {
  open: boolean;
  /** 올리는 중이면 버튼을 잠근다. */
  submitting?: boolean;
  onClose: () => void;
  /** 실패하면 거부(reject)한다. 그때는 입력을 지우지 않는다. */
  onSubmit: (draft: MatePostDraft) => Promise<void> | void;
}

// 서버 규칙: 활동은 지금부터 1시간 뒤부터 고를 수 있다.
const MIN_LEAD_MS = 60 * 60 * 1000;

export function MateComposeOverlay({ open, submitting = false, onClose, onSubmit }: MateComposeOverlayProps) {
  const [draft, setDraft] = useState(INITIAL_DRAFT);
  const [picker, setPicker] = useState<'activity' | 'deadline' | null>(null);
  const { present, closing, onAnimationEnd } = usePresence(open);
  // 입력은 다시 열 때 비운다. 닫을 때 비우면 닫히는 애니메이션 동안 빈 칸이 비친다. 올리기에 실패하면 창이 열린 채라 입력이 남는다.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(INITIAL_DRAFT);
      setPicker(null);
    }
  }
  const categories = mateCategories.filter((category): category is MateCategory => category !== 'ALL');
  const isPurchase = draft.category === 'GROUP_BUY';
  const activityAt = new Date(draft.activityAt).getTime();
  const deadlineAt = new Date(draft.deadlineAt).getTime();
  const valid = Boolean(
    draft.title.trim()
    && draft.activityAt
    && draft.deadlineAt
    && activityAt >= Date.now() + MIN_LEAD_MS
    && deadlineAt > Date.now()
    && deadlineAt < activityAt
    && (isPurchase ? Number(draft.estimatedFee) > 0 : draft.place.trim()),
  );

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open]);

  if (!present) return null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || submitting) return;
    try {
      await onSubmit(draft);
    } catch {
      // 실패하면 창과 입력을 그대로 둔다.
    }
  };

  const cancel = onClose;

  return (
    <div className={['fixed inset-0 z-50', closing ? 'pointer-events-none' : ''].join(' ')}>
      <button
        type="button"
        aria-label="작성 닫기"
        className={[
          'absolute inset-0 cursor-default bg-surface-overlay motion-reduce:animate-none',
          closing ? 'animate-irum-fade-out' : 'animate-irum-fade-in',
        ].join(' ')}
        onClick={cancel}
      />
      <div
        ref={refract}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mate-compose-title"
        // 유리는 움직이는 상자에 직접 준다. 안쪽 상자에 주면 열림 움직임 때문에 뒤 화면이 흐려지지 않는다.
        className={[
          'absolute inset-x-2 bottom-[calc(12px+var(--safe-area-bottom))] top-[calc(8px+var(--safe-area-top))] mx-auto flex max-w-[464px] items-center overflow-hidden rounded-sheet glass-panel',
          'motion-reduce:animate-none',
          closing ? 'animate-irum-rise-out' : 'animate-irum-rise-in',
        ].join(' ')}
        onAnimationEnd={onAnimationEnd}
      >
        <div className="flex h-full w-full flex-col">
          {/* 제목을 가운데 두려고 닫기 버튼과 같은 폭(44px)의 빈칸을 왼쪽에 둔다. */}
          <header className="grid h-[52px] shrink-0 grid-cols-[44px_1fr_44px] items-center px-1.5 pt-1">
            <span aria-hidden="true" />
            <h2 id="mate-compose-title" className="m-0 text-center text-title-3 font-bold tracking-irum-tight text-fg-strong">모집 글 작성</h2>
            <button
              type="button"
              aria-label="닫기"
              className="flex size-11 items-center justify-center rounded-pill text-fg-body hover:bg-primary-soft focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
              onClick={cancel}
            >
              <MateIcon name="x" className="size-[22px]" />
            </button>
          </header>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
          <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 pb-1 pt-1 [scrollbar-width:none]">
          <fieldset>
            <legend className="mb-2 text-body-sm font-semibold text-fg-body">카테고리</legend>
            {/* 네 칩을 한 줄에 둔다(좁은 화면에서는 옆으로 밀어서 본다). 위아래 여백은 선택 칩의 빛이 잘리지 않게 넓히고 같은 만큼 되돌린다. */}
            <div className="-mx-5 -mb-9 -mt-3 flex gap-1.5 overflow-x-auto px-5 pb-9 pt-3 [scrollbar-width:none]">
              {categories.map((category) => (
                <FilterChip
                  key={category}
                  className="px-3.5"
                  selected={draft.category === category}
                  leading={<MateCategoryIcon category={category} className="size-[18px]" />}
                  onClick={() => setDraft((current) => ({ ...current, category }))}
                >
                  {mateCategoryLabels[category]}
                </FilterChip>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-3.5">
            <TextField
              label="모집 제목"
              placeholder={isPurchase ? '예: 생수 2L 24병 나눠 사요' : '예: 오늘 저녁 학식 같이 드실 분'}
              maxLength={60}
              value={draft.title}
              onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
            />
            <TextField
              label="모집 내용"
              placeholder="함께할 활동이나 참여 조건을 알려 주세요"
              maxLength={80}
              value={draft.content}
              onChange={(event) => setDraft((current) => ({ ...current, content: event.target.value }))}
              helperText={`${draft.content.length}/80자`}
            />
            {!isPurchase ? (
              <TextField
                label="만날 장소"
                placeholder="예: 학생회관 앞"
                value={draft.place}
                onChange={(event) => setDraft((current) => ({ ...current, place: event.target.value }))}
              />
            ) : null}
            <DateTimeField
              label={isPurchase ? '수령·나눔 일시' : '활동 일시'}
              value={draft.activityAt}
              open={picker === 'activity'}
              onToggle={() => setPicker((current) => current === 'activity' ? null : 'activity')}
              onChange={(activityAt) => setDraft((current) => ({ ...current, activityAt }))}
              errorMessage={draft.activityAt && activityAt < Date.now() + MIN_LEAD_MS
                ? '활동 일시는 지금부터 1시간 뒤부터 고를 수 있어요.'
                : undefined}
            />
            <DateTimeField
              label="모집 마감 일시"
              value={draft.deadlineAt}
              open={picker === 'deadline'}
              onToggle={() => setPicker((current) => current === 'deadline' ? null : 'deadline')}
              onChange={(deadlineAt) => setDraft((current) => ({ ...current, deadlineAt }))}
              errorMessage={draft.activityAt && draft.deadlineAt && deadlineAt >= activityAt
                ? '모집 마감은 활동 일시보다 빨라야 해요.'
                : undefined}
            />
            {isPurchase ? (
              <TextField
                label="예상 비용"
                inputMode="numeric"
                placeholder="예상 비용을 입력해 주세요"
                value={draft.estimatedFee}
                onChange={(event) => setDraft((current) => ({ ...current, estimatedFee: event.target.value.replace(/\D/g, '').slice(0, 8) }))}
                helperText="참여 인원에 따라 1인 예상 금액을 계산해 드려요."
              />
            ) : null}
          </div>

          <fieldset>
            <legend className="mb-2 text-body-sm font-semibold text-fg-body">추가로 모집할 인원</legend>
            <div className="flex items-center justify-between rounded-control bg-glass-input p-2 ring-1 ring-inset ring-glass-edge">
              <button
                type="button"
                className="size-11 rounded-pill bg-surface-card text-title-2 text-fg-body shadow-xs disabled:opacity-40"
                disabled={draft.maxParticipants <= 1}
                aria-label="인원 줄이기"
                onClick={() => setDraft((current) => ({ ...current, maxParticipants: current.maxParticipants - 1 }))}
              >−</button>
              <strong className="text-title-3 text-fg-strong">추가 {draft.maxParticipants}명</strong>
              <button
                type="button"
                className="size-11 rounded-pill bg-surface-card text-title-2 text-fg-body shadow-xs disabled:opacity-40"
                disabled={draft.maxParticipants >= 19}
                aria-label="인원 늘리기"
                onClick={() => setDraft((current) => ({ ...current, maxParticipants: current.maxParticipants + 1 }))}
              >+</button>
            </div>
          </fieldset>

          </div>
          <div className="shrink-0 px-5 pb-4 pt-3">
            <Button type="submit" size="lg" fullWidth disabled={!valid} loading={submitting}>
              모집 글 올리기
            </Button>
          </div>
        </form>
        </div>
      </div>
    </div>
  );
}
