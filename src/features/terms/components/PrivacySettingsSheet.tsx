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

// MY 개인정보 설정 시트. 동의안 v2.0부터 인증 사진 AI 학습 활용·서비스 이용 기록 분석은 서버에서 비활성이라 새로 동의받지 않는다.
// 예전에 동의한 사람만 그 항목이 보이고, 스위치를 끄면 바로 철회된다(철회는 동의만큼 쉬워야 함, ADR 0010 결정 6).
export function PrivacySettingsSheet({ open, onClose }: PrivacySettingsSheetProps) {
  return (
    <BottomSheet open={open} title="개인정보 설정" onClose={onClose}>
      <PrivacySettingsContent />
    </BottomSheet>
  );
}

// 시트가 열렸을 때만 그려져, 동의 상태도 그때 읽는다.
function PrivacySettingsContent() {
  const rows: { key: ConsentKey; consent: OptionalConsent }[] = [
    { key: 'aiCertTraining', consent: useAiConsent() },
    { key: 'usageAnalytics', consent: useUsageAnalyticsConsent() },
  ];
  const visible = rows.filter(({ consent }) => isWithdrawable(consent));
  const loading = rows.some(({ consent }) => consent.agreed === null && !consent.loadErrorMessage);

  if (visible.length === 0 && !loading) {
    return <p className="text-body text-fg-muted">지금은 따로 설정할 선택 동의가 없어요.</p>;
  }
  return (
    <div className="flex flex-col gap-5">
      {visible.map(({ key, consent }) => (
        <OptionalConsentRow key={key} consentKey={key} consent={consent} />
      ))}
    </div>
  );
}

// 동의한 상태이거나(철회할 수 있음) 철회하는 중이거나, 상태를 읽지 못해 다시 시도해야 할 때 보인다.
function isWithdrawable(consent: OptionalConsent): boolean {
  return consent.agreed === true || consent.isChanging || Boolean(consent.loadErrorMessage);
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
          disabled={consent.agreed !== true || consent.isChanging}
          onCheckedChange={(checked) => {
            // 새 동의는 받지 않는다. 끄기(철회)만 보낸다.
            if (!checked) consent.change(false);
          }}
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
