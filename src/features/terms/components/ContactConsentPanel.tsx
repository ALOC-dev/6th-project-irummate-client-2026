import { useState } from 'react';

import { Button, InlineEmpty, Skeleton } from '@shared/ui';

import { CONTACT_CONSENT } from '../config/featureConsents';
import type { ContactConsent } from '../hooks/useFeatureConsents';
import { semesterLabel } from '../model/contactConsent';
import { ConsentCheck } from './ConsentCheck';
import { PolicyDocument } from './PolicyDocument';

// 최종 확정 상대에게 연락처를 제공하는 동의(연락처 시트 안). 동의 전: 동의서, 동의 후: 상대 대기 안내와 철회.
export function ContactConsentPanel({ consent }: { consent: ContactConsent }) {
  const [checked, setChecked] = useState(false);
  const { context, isLoading, isLoadError, isChanging, errorMessage, change, refresh } = consent;

  if (isLoading) {
    return (
      <div role="status" className="flex flex-col gap-3">
        <span className="sr-only">동의 상태를 불러오는 중</span>
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-24 w-full rounded-control" />
      </div>
    );
  }
  if (isLoadError) {
    return (
      <div role="alert" className="flex items-center gap-3">
        <InlineEmpty icon="cloud-warning" tone="error" title="동의 상태를 불러오지 못했어요" className="flex-1" />
        <Button size="sm" variant="secondary" onClick={refresh}>
          다시 시도
        </Button>
      </div>
    );
  }
  if (!context || (!context.agreed && !context.canAgree)) {
    return (
      <p className="text-body-sm break-keep text-fg-body">
        지금은 연락처를 교환할 수 없어요. 매칭 기간 중 두 사람의 기숙사 인증이 모두 유효해야 해요.
      </p>
    );
  }

  const error = errorMessage ? (
    <p role="alert" className="text-caption font-medium text-danger">
      {errorMessage}
    </p>
  ) : null;

  if (context.agreed) {
    return (
      <div className="flex flex-col gap-3">
        {context.available ? null : (
          <div className="flex items-center gap-3">
            <p className="flex-1 text-body-sm break-keep text-fg-body">
              내 연락처 제공에 동의했어요. 상대도 동의하면 서로의 연락처를 볼 수 있어요.
            </p>
            <Button size="sm" variant="secondary" onClick={refresh}>
              새로 고침
            </Button>
          </div>
        )}
        <p className="text-caption break-keep text-fg-muted">
          동의를 철회하면 두 사람 모두 상대의 연락처를 더 볼 수 없고, 따로 저장한 상대의 연락처도 삭제해야 해요.
        </p>
        {error}
        <Button size="sm" variant="secondary" loading={isChanging} loadingLabel="철회하는 중" onClick={() => change('WITHDRAW')}>
          연락처 제공 동의 철회
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <dl className="m-0 flex flex-col gap-3 rounded-control bg-surface-reading p-4">
        <div className="flex items-start justify-between gap-4">
          <dt className="shrink-0 text-body-sm text-fg-muted">학기</dt>
          <dd className="m-0 text-right text-body-sm font-semibold break-keep text-fg-strong">{semesterLabel(context.semester)}</dd>
        </div>
        <div className="flex items-start justify-between gap-4">
          <dt className="shrink-0 text-body-sm text-fg-muted">최종 확정 상대</dt>
          <dd className="m-0 min-w-0 text-right text-body-sm font-semibold break-words text-primary-strong">{context.partnerNickname}</dd>
        </div>
        <div className="flex items-start justify-between gap-4">
          <dt className="shrink-0 text-body-sm text-fg-muted">내 제공 정보</dt>
          <dd className="m-0 min-w-0 text-right text-body-sm font-semibold break-words text-fg-strong">
            <span className="block">{context.myName}</span>
            <span className="block">{context.myPhone}</span>
          </dd>
        </div>
      </dl>
      <PolicyDocument doc={CONTACT_CONSENT.doc} />
      <ConsentCheck
        text={CONTACT_CONSENT.agreementText}
        required={false}
        checked={checked}
        disabled={isChanging}
        onToggle={() => setChecked((value) => !value)}
      />
      {error}
      <Button
        size="lg"
        fullWidth
        disabled={!checked}
        loading={isChanging}
        loadingLabel="동의를 저장하는 중"
        onClick={() => {
          setChecked(false);
          change('AGREE');
        }}
      >
        동의하고 연락처 교환하기
      </Button>
    </div>
  );
}
