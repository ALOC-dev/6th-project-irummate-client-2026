import { useState } from 'react';

import { Button } from '@shared/ui';

import type { SurveyDeleteTarget } from '../../api/surveyApi';
import { SURVEY_COPY } from '../../config/surveyCopy';
import { useDeleteSurvey, useMySurvey } from '../../hooks/useSurvey';
import { surveyDraftStorage } from '../../model/surveyDraftStorage';

// MY 개인정보 동의 관리 안의 "설문 답변 삭제". 동의 철회와 달리 동의는 그대로 두고 답변만 지운다.
// 낸 설문이 없으면 그리지 않는다. 자기소개를 적었을 때만 자기소개 삭제를 보인다.
export function SurveyDeletePanel({ userId }: { userId: string }) {
  const survey = useMySurvey();
  const remove = useDeleteSurvey();
  const [asking, setAsking] = useState<SurveyDeleteTarget | null>(null);
  if (!survey.data) return null;

  const targets: SurveyDeleteTarget[] = survey.data.draft.introduce.trim() ? ['INTRODUCTION', 'ALL'] : ['ALL'];
  const submit = (target: SurveyDeleteTarget) =>
    remove.mutate(target, {
      onSuccess: () => {
        if (target === 'ALL') surveyDraftStorage.clear(userId);
        setAsking(null);
      },
    });

  return (
    <section aria-label={SURVEY_COPY.deleteTitle} className="mt-6 flex flex-col gap-3 border-t border-border-subtle pt-5">
      <div>
        <h3 className="m-0 text-body font-semibold text-fg-strong">{SURVEY_COPY.deleteTitle}</h3>
        <p className="m-0 mt-1 break-keep text-caption text-fg-muted">{SURVEY_COPY.deleteDescription}</p>
      </div>
      {asking ? (
        <>
          <p role="alert" className="m-0 break-keep text-body-sm text-fg-body">{SURVEY_COPY.deleteNotice[asking]}</p>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={remove.isPending} onClick={() => setAsking(null)}>
              {SURVEY_COPY.deleteCancel}
            </Button>
            <Button size="sm" variant="danger" loading={remove.isPending} loadingLabel="삭제하는 중" onClick={() => submit(asking)}>
              {SURVEY_COPY.deleteConfirm}
            </Button>
          </div>
        </>
      ) : (
        <div className="flex gap-2">
          {targets.map((target) => (
            <Button key={target} size="sm" variant="secondary" onClick={() => { remove.reset(); setAsking(target); }}>
              {SURVEY_COPY.deleteButton[target]}
            </Button>
          ))}
        </div>
      )}
      {remove.isError ? <p role="alert" className="m-0 text-caption font-medium text-danger">{SURVEY_COPY.deleteFailed}</p> : null}
    </section>
  );
}
