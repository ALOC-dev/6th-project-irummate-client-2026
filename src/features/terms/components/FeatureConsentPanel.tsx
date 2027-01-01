import { useState } from 'react';

import { Button, InlineEmpty, Skeleton } from '@shared/ui';

import { FEATURE_CONSENTS, type FeatureConsentType } from '../config/featureConsents';
import { useFeatureConsents } from '../hooks/useFeatureConsents';
import { ConsentCheck } from './ConsentCheck';
import { PolicyDocument } from './PolicyDocument';

export interface FeatureConsentPanelProps {
  // 이 기능에 필요한 동의. 아직 동의하지 않은 것을 순서대로 하나씩 받는다.
  types: readonly FeatureConsentType[];
  // 모두 동의한 뒤 한 번 부른다. 동의 상태를 다시 읽기 전이라, 동의 전에 받은 화면 데이터를 여기서 비울 수 있다.
  onAgreed(): unknown;
  // 시트 제목이 이미 동의서 제목이면 여기서는 뺀다(제목이 두 번 나오지 않게).
  hideTitle?: boolean;
}

// 기능을 쓰기 전에 받는 동의: 동의서 본문, 동의 문장 체크, 버튼. 화면과 시트가 함께 쓴다.
export function FeatureConsentPanel({ types, onAgreed, hideTitle = false }: FeatureConsentPanelProps) {
  const { states, isLoadError, isChanging, errorMessage, change, retry } = useFeatureConsents();
  const [checkedType, setCheckedType] = useState<FeatureConsentType | null>(null);

  if (isLoadError) {
    return (
      <div role="alert" className="flex items-center gap-3">
        <InlineEmpty icon="cloud-warning" tone="error" title="동의 상태를 불러오지 못했어요" className="flex-1" />
        <Button size="sm" variant="secondary" onClick={retry}>
          다시 시도
        </Button>
      </div>
    );
  }
  if (!states) {
    return (
      <div role="status" className="flex flex-col gap-3">
        <span className="sr-only">동의 상태를 불러오는 중</span>
        <Skeleton className="h-5 w-3/5" />
        <Skeleton className="h-40 w-full rounded-control" />
      </div>
    );
  }
  const missing = types.filter((type) => !states[type].agreed);
  const type = missing[0];
  if (!type) return null;
  const item = FEATURE_CONSENTS[type];
  const checked = checkedType === type;

  return (
    <section aria-label={hideTitle ? undefined : item.doc.title} className="flex flex-col gap-4">
      {hideTitle ? null : <h3 className="text-title-3 font-bold tracking-irum-tight break-keep text-fg-strong">{item.doc.title}</h3>}
      <PolicyDocument doc={item.doc} />
      <ConsentCheck
        text={item.agreementText}
        required={item.required}
        checked={checked}
        disabled={isChanging}
        onToggle={() => setCheckedType(checked ? null : type)}
      />
      {errorMessage ? (
        <p role="alert" className="text-caption font-medium text-danger">
          {errorMessage}
        </p>
      ) : null}
      <Button
        size="lg"
        fullWidth
        disabled={!checked}
        loading={isChanging}
        loadingLabel="동의를 저장하는 중"
        onClick={() => change({ type, action: 'AGREE', onSaved: missing.length === 1 ? onAgreed : undefined })}
      >
        동의하고 계속하기
      </Button>
    </section>
  );
}
