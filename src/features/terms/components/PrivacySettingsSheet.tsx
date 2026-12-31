import { useId, useState } from 'react';

import { BottomSheet, Button, Switch } from '@shared/ui';

import { findConsentItem, type ConsentKey } from '../config/terms';
import { useAiConsent, useUsageAnalyticsConsent } from '../hooks/useAiConsent';
import type { OptionalConsent } from '../hooks/useOptionalConsent';
import { PolicyDocument } from './PolicyDocument';

export interface PrivacySettingsSheetProps {
  open: boolean;
  // 닫기(바깥 누르기·닫기 버튼·Esc). 페이지는 기록 뒤로가기로 닫는다.
  onClose(): void;
}

// MY 개인정보 설정 시트. 선택 동의(인증 사진 AI 학습 활용, 서비스 이용 기록 분석)를 켜고 끄고, 동의서 본문을 펼쳐 볼 수 있다.
// 철회는 동의만큼 쉬워야 해서 스위치 하나로 바로 바뀐다(ADR 0010 결정 6, ADR 0022).
export function PrivacySettingsSheet({ open, onClose }: PrivacySettingsSheetProps) {
  return (
    <BottomSheet open={open} title="개인정보 설정" onClose={onClose}>
      <div className="flex flex-col gap-5">
        <AiConsentRow />
        <UsageAnalyticsConsentRow />
      </div>
    </BottomSheet>
  );
}

// 시트가 열렸을 때만 그려져, 동의 상태도 그때 읽는다.
function AiConsentRow() {
  return <OptionalConsentRow consentKey="aiCertTraining" consent={useAiConsent()} />;
}

function UsageAnalyticsConsentRow() {
  return <OptionalConsentRow consentKey="usageAnalytics" consent={useUsageAnalyticsConsent()} />;
}

function OptionalConsentRow({ consentKey, consent }: { consentKey: ConsentKey; consent: OptionalConsent }) {
  const [docOpen, setDocOpen] = useState(false);
  const docId = useId();
  const item = findConsentItem(consentKey);
  const label = item?.label ?? '';

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-body font-semibold text-fg-strong">
            <span className="text-fg-subtle">[선택]</span> {label}
          </p>
          <button
            type="button"
            aria-expanded={docOpen}
            aria-controls={docId}
            onClick={() => setDocOpen((value) => !value)}
            className="mt-1 rounded-control py-1 text-caption font-semibold text-fg-subtle focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
          >
            {docOpen ? '접기' : '보기'}
          </button>
        </div>
        <Switch
          label={label}
          checked={consent.agreed === true}
          disabled={consent.agreed === null || consent.isChanging}
          onCheckedChange={consent.change}
        />
      </div>
      {consent.loadErrorMessage ? (
        <div className="flex items-center gap-3">
          <p role="alert" className="min-w-0 flex-1 text-caption font-medium text-danger">
            {consent.loadErrorMessage}
          </p>
          <Button variant="secondary" size="sm" onClick={consent.retry}>
            다시 시도
          </Button>
        </div>
      ) : null}
      {consent.errorMessage ? (
        <p role="alert" className="text-caption font-medium text-danger">
          {consent.errorMessage}
        </p>
      ) : null}
      {docOpen && item ? (
        <div id={docId} className="rounded-control bg-surface-sunken p-4">
          <PolicyDocument doc={item.doc} />
        </div>
      ) : null}
    </div>
  );
}
