import { useEffect, useState, type ReactNode } from 'react';

import { isAppError } from '@shared/api';
import { Button, ChoiceGroup, EmptyState, Icon, IconButton, Skeleton, StepFormLayout } from '@shared/ui';

import { SURVEY_ERROR_CODES, type MySurvey } from '../../api/surveyApi';
import { SURVEY_COPY } from '../../config/surveyCopy';
import { SURVEY_STEPS, type SurveyStep } from '../../config/surveyQuestions';
import { useMySurvey, useSaveSurvey } from '../../hooks/useSurvey';
import {
  EMPTY_SURVEY_DRAFT,
  firstIncompleteStep,
  isStepComplete,
  toggleImportant,
  type SurveyDraft,
} from '../../model/surveyAnswers';
import { surveyDraftStorage } from '../../model/surveyDraftStorage';
import { ImportantFieldPicker } from './ImportantFieldPicker';
import { IntroduceField } from './IntroduceField';
import { SmokingChoice } from './SmokingChoice';

export type SurveyResult = 'submitted' | 'edited';

export interface SurveyFormProps {
  // 임시 저장을 사용자별로 나누는 값(페이지가 세션에서 넘긴다). 비우면 임시 저장을 쓰지 않는다.
  userId: string;
  // 주소의 쪽 번호(0부터). 아직 채우지 않은 쪽보다 뒤면 그 쪽으로 당긴다.
  stepIndex: number;
  // 다음 쪽으로(기록을 쌓아 뒤로가기가 이전 쪽으로 가게 한다)
  onNext(index: number): void;
  // 주소의 쪽이 아직 채우지 않은 쪽보다 뒤라 앞 쪽으로 당겼을 때, 주소도 그 쪽으로 바꾼다(기록은 쌓지 않는다).
  onReplace(index: number): void;
  // 이전 쪽으로(기록 뒤로가기)
  onBack(): void;
  // 설문을 닫는다(첫 쪽의 뒤로, 닫기 버튼)
  onExit(): void;
  onDone(result: SurveyResult): void;
  // 자기소개 수집·이용 동의. 동의 전에는 입력칸을 막고 content(동의 체크)를 보이며, 자기소개를 보내지 않는다.
  // feature끼리 import하지 않으므로 페이지가 terms의 것을 넘긴다.
  introduceConsent: { agreed: boolean; content: ReactNode };
  // 저장할 때 서버가 동의 없음으로 막았다(다른 기기에서 철회함). 페이지가 동의 상태를 다시 읽는다.
  onConsentRequired?(): void;
}

interface StepBodyProps extends Pick<SurveyFormProps, 'introduceConsent'> {
  step: SurveyStep;
  draft: SurveyDraft;
  onChange(next: SurveyDraft): void;
}

function StepBody({ step, draft, introduceConsent, onChange }: StepBodyProps) {
  switch (step.kind) {
    case 'answer':
      return (
        <ChoiceGroup
          label={step.question}
          labelHidden
          layout="column"
          options={step.options.map((option) => ({ value: String(option.value), label: option.label }))}
          value={draft.answers[step.field] === undefined ? null : String(draft.answers[step.field])}
          onChange={(value) => onChange({ ...draft, answers: { ...draft.answers, [step.field]: Number(value) } })}
        />
      );
    case 'smoking':
      return (
        <SmokingChoice
          label={step.question}
          options={step.options}
          value={draft.smokingStatus}
          onChange={(smokingStatus) => onChange({ ...draft, smokingStatus })}
        />
      );
    case 'introduce':
      return (
        <div className="flex flex-col gap-4">
          {introduceConsent.agreed ? null : introduceConsent.content}
          <IntroduceField
            label={step.question}
            value={introduceConsent.agreed ? draft.introduce : ''}
            maxLength={step.maxLength}
            disabled={!introduceConsent.agreed}
            onChange={(introduce) => onChange({ ...draft, introduce })}
          />
        </div>
      );
    case 'important':
      return (
        <ImportantFieldPicker
          label={step.question}
          selected={draft.visibleProfileFields}
          max={step.max}
          onToggle={(field) => onChange(toggleImportant(draft, field, step.max))}
        />
      );
  }
}

function CloseButton({ onExit }: { onExit(): void }) {
  return (
    <IconButton label={SURVEY_COPY.close} variant="ghost" size="sm" onClick={onExit}>
      <Icon name="x" className="size-5.5 text-fg-strong" />
    </IconButton>
  );
}

function LoadedSurveyForm({
  userId,
  initial,
  stepIndex,
  onNext,
  onReplace,
  onBack,
  onExit,
  onDone,
  introduceConsent,
  onConsentRequired,
}: SurveyFormProps & { initial: MySurvey | null }) {
  const isEdit = initial !== null;
  // 첫 제출에는 임시 저장이 있으면 이어서 한다. 수정은 서버에 저장된 답으로 시작한다(임시 저장은 첫 제출에만 쓴다).
  const [draft, setDraftState] = useState<SurveyDraft>(
    () => (isEdit ? null : surveyDraftStorage.read(userId)) ?? initial?.draft ?? EMPTY_SURVEY_DRAFT,
  );
  const setDraft = (next: SurveyDraft) => {
    setDraftState(next);
    if (!isEdit) surveyDraftStorage.write(userId, next);
  };
  // 다른 기기에서 이미 낸 설문이면 이 기기에 남은 첫 제출 임시 저장은 쓸 데가 없다.
  useEffect(() => {
    if (isEdit) surveyDraftStorage.clear(userId);
  }, [isEdit, userId]);
  const save = useSaveSurvey();

  const total = SURVEY_STEPS.length;
  const firstIncomplete = firstIncompleteStep(draft);
  const reachable = firstIncomplete === -1 ? total - 1 : firstIncomplete;
  const index = Math.min(Math.max(stepIndex, 0), reachable);
  const step = SURVEY_STEPS[index]!;
  const last = index === total - 1;
  const complete = isStepComplete(step, draft);

  // 주소(?q=)가 채우지 않은 쪽보다 뒤면 화면은 앞 쪽을 보이므로, 주소도 맞춰 뒤로가기·닫기가 어긋나지 않게 한다.
  useEffect(() => {
    if (index !== stepIndex) onReplace(index);
  }, [index, stepIndex, onReplace]);

  const submit = () => {
    save.mutate(
      // 동의를 철회했거나 동의 전이면 남아 있던 자기소개를 보내지 않는다.
      { draft: introduceConsent.agreed ? draft : { ...draft, introduce: '' }, isEdit },
      {
        onSuccess: () => {
          surveyDraftStorage.clear(userId);
          onDone(isEdit ? 'edited' : 'submitted');
        },
        onError: (error) => {
          if (isAppError(error) && error.code === SURVEY_ERROR_CODES.consentRequired) onConsentRequired?.();
        },
      },
    );
  };

  const errorMessage = save.error ? (isAppError(save.error) ? save.error.message : SURVEY_COPY.saveError) : null;

  return (
    <StepFormLayout
      step={{ current: index + 1, total }}
      eyebrow={SURVEY_COPY.stepLabel(index + 1)}
      title={step.question}
      description={step.kind === 'introduce' ? SURVEY_COPY.introduceOptional : isEdit ? SURVEY_COPY.editHint : undefined}
      onBack={index === 0 ? onExit : onBack}
      backLabel={index === 0 ? SURVEY_COPY.close : SURVEY_COPY.back}
      headerAction={<CloseButton onExit={onExit} />}
      footer={(
        <>
          {errorMessage ? (
            <p role="alert" className="m-0 mb-2 text-center text-body-sm text-danger">
              {errorMessage}
            </p>
          ) : null}
          <Button
            size="lg"
            fullWidth
            disabled={!complete}
            loading={save.isPending}
            loadingLabel="설문을 저장하는 중"
            onClick={last ? submit : () => onNext(index + 1)}
          >
            {last ? (isEdit ? SURVEY_COPY.editDone : SURVEY_COPY.submit) : SURVEY_COPY.next}
          </Button>
        </>
      )}
    >
      <StepBody step={step} draft={draft} introduceConsent={introduceConsent} onChange={setDraft} />
    </StepFormLayout>
  );
}

// 생활 패턴 설문(v1.6 MY-02). 낸 설문이 있으면 수정, 없으면 첫 제출이다.
// 쪽 번호는 페이지가 주소(?q=)로 관리하고, 답은 이 화면이 들고 있다가 마지막 쪽에서 한 번에 보낸다.
// 고를 때마다 기기에 임시 저장해, 나갔다 들어와도 고른 답이 남는다.
export function SurveyForm(props: SurveyFormProps) {
  const mine = useMySurvey();

  if (mine.isPending) {
    return (
      <div role="status" className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col gap-3 px-5 pt-[calc(var(--safe-area-top)+96px)]">
        <span className="sr-only">불러오는 중</span>
        <Skeleton className="h-7 w-3/5" />
        <Skeleton className="mb-4 h-4 w-2/5" />
        <Skeleton className="h-14 w-full rounded-control" />
        <Skeleton className="h-14 w-full rounded-control" />
        <Skeleton className="h-14 w-full rounded-control" />
      </div>
    );
  }
  if (mine.isError) {
    return (
      <div className="flex min-h-dvh flex-col">
        <div className="flex min-h-[calc(var(--topbar-height)+var(--safe-area-top))] items-center justify-end px-4 pt-[var(--safe-area-top)]">
          <CloseButton onExit={props.onExit} />
        </div>
        <EmptyState
          tone="error"
          art="clipboard"
          title={SURVEY_COPY.loadError}
          action={<Button variant="secondary" onClick={() => void mine.refetch()}>{SURVEY_COPY.retry}</Button>}
        />
      </div>
    );
  }
  return <LoadedSurveyForm {...props} initial={mine.data} />;
}
