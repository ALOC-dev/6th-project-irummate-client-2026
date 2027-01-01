import { useId, useState } from 'react';

import { FEATURE_CONSENTS } from '../config/featureConsents';
import { useFeatureConsents } from '../hooks/useFeatureConsents';
import { ConsentCheck } from './ConsentCheck';
import { PolicyDocument } from './PolicyDocument';

const ITEM = FEATURE_CONSENTS.SURVEY_INTRO_COLLECTION;

// 설문의 자기소개 쪽에서 받는 선택 동의. 체크하면 바로 저장되고 입력칸이 열린다. 동의하지 않아도 다음 쪽으로 갈 수 있다.
export function SurveyIntroConsent() {
  const { states, isChanging, errorMessage, change } = useFeatureConsents();
  const [docOpen, setDocOpen] = useState(false);
  const docId = useId();

  return (
    <div className="flex flex-col gap-2">
      <ConsentCheck
        text={ITEM.agreementText}
        required={ITEM.required}
        checked={states?.SURVEY_INTRO_COLLECTION.agreed ?? false}
        disabled={!states || isChanging}
        onToggle={() => change({ type: 'SURVEY_INTRO_COLLECTION', action: 'AGREE' })}
      />
      <button
        type="button"
        aria-expanded={docOpen}
        aria-controls={docId}
        onClick={() => setDocOpen((value) => !value)}
        className="self-start rounded-control px-1 py-1 text-caption font-semibold text-fg-subtle focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
      >
        {docOpen ? '동의서 접기' : '동의서 보기'}
      </button>
      {errorMessage ? (
        <p role="alert" className="text-caption font-medium text-danger">
          {errorMessage}
        </p>
      ) : null}
      {docOpen ? (
        <div id={docId}>
          <PolicyDocument doc={ITEM.doc} />
        </div>
      ) : null}
    </div>
  );
}
