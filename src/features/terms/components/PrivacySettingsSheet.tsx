import { useQueryClient } from '@tanstack/react-query';
import { useId, useState, type ReactNode } from 'react';

import { BottomSheet, Button, Switch } from '@shared/ui';

import { FAQ_TRANSFER_CONSENT, findConsentItem, type PolicyDoc } from '../config/terms';
import { FEATURE_CONSENT_TYPES, FEATURE_CONSENTS, type FeatureConsentType } from '../config/featureConsents';
import { useAiConsent, useFaqTransferConsent, useUsageAnalyticsConsent } from '../hooks/useAiConsent';
import { useFeatureConsents } from '../hooks/useFeatureConsents';
import type { OptionalConsent } from '../hooks/useOptionalConsent';
import { PolicyDocument } from './PolicyDocument';

export interface PrivacySettingsSheetProps {
  open: boolean;
  // 닫기(바깥 누르기·닫기 버튼·Esc). 페이지는 기록 뒤로가기로 닫는다.
  onClose(): void;
  // 기능별 동의를 철회한 뒤 부른다. 인증 동의를 철회하면 인증이 끝나므로 페이지가 세션을 다시 확인한다.
  onFeatureWithdrawn?(type: FeatureConsentType): unknown;
  // AI FAQ 국외이전 철회 요청이 끝난 뒤 부른다. 이룸봇이 기억한 동의 여부를 페이지가 버린다.
  onFaqTransferChanged?(): void;
  // 동의 목록 아래에 둘 것(설문 답변 삭제). 다른 feature 컴포넌트라 페이지가 넘긴다.
  children?: ReactNode;
}

// MY 개인정보 동의 관리 시트. 이름은 처리방침 원문의 철회 경로("마이페이지 → 개인정보 동의 관리")와 같다.
// 여기서는 선택 동의를 철회만 한다. 인증 사진 AI 학습 활용·서비스 이용 기록 분석은 동의안 v2.0부터 비활성이라 새로 받지 않고,
// AI FAQ 국외이전은 이룸봇 첫 질문 때 받는다. 동의한 항목만 보이고, 스위치를 끄면 바로 철회된다(철회는 동의만큼 쉬워야 함, ADR 0010 결정 6).
export function PrivacySettingsSheet({ open, onClose, onFeatureWithdrawn, onFaqTransferChanged, children }: PrivacySettingsSheetProps) {
  return (
    <BottomSheet open={open} title="개인정보 동의 관리" onClose={onClose}>
      <PrivacySettingsContent onFeatureWithdrawn={onFeatureWithdrawn} onFaqTransferChanged={onFaqTransferChanged} />
      {open ? children : null}
    </BottomSheet>
  );
}

// 시트가 열렸을 때만 그려져, 동의 상태도 그때 읽는다.
function PrivacySettingsContent({
  onFeatureWithdrawn,
  onFaqTransferChanged,
}: Pick<PrivacySettingsSheetProps, 'onFeatureWithdrawn' | 'onFaqTransferChanged'>) {
  const queryClient = useQueryClient();
  const aiCertTraining = findConsentItem('aiCertTraining');
  const usageAnalytics = findConsentItem('usageAnalytics');
  const rows: ConsentRow[] = [
    { id: 'aiCertTraining', label: aiCertTraining?.label ?? '', doc: aiCertTraining?.doc, consent: useAiConsent() },
    { id: 'usageAnalytics', label: usageAnalytics?.label ?? '', doc: usageAnalytics?.doc, consent: useUsageAnalyticsConsent() },
    { id: 'faqTransfer', label: FAQ_TRANSFER_CONSENT.label, doc: FAQ_TRANSFER_CONSENT.doc, consent: useFaqTransferConsent(onFaqTransferChanged) },
  ];
  const features = useFeatureConsents();
  const featureTypes = FEATURE_CONSENT_TYPES.filter((type) => features.states?.[type].withdrawable);
  const visible = rows.filter(({ consent }) => isWithdrawable(consent));
  const loading = (!features.states && !features.isLoadError) || rows.some(({ consent }) => consent.agreed === null && !consent.loadErrorMessage);

  if (visible.length === 0 && featureTypes.length === 0 && !features.isLoadError && !loading) {
    return <p className="text-body text-fg-muted">지금은 따로 설정할 선택 동의가 없어요.</p>;
  }
  return (
    <div className="flex flex-col gap-5">
      {visible.map((row) => (
        <OptionalConsentRow key={row.id} row={row} />
      ))}
      {featureTypes.map((type) => (
        <FeatureConsentRow
          key={type}
          type={type}
          isChanging={features.isChanging}
          onWithdraw={() =>
            features.change({
              type,
              action: 'WITHDRAW',
              onSaved: async () => {
                // 설문·추천·인증·연락처가 서버에서 함께 바뀌므로 받아 둔 화면 데이터를 모두 다시 읽는다.
                await onFeatureWithdrawn?.(type);
                void queryClient.invalidateQueries();
              },
            })
          }
        />
      ))}
      {features.isLoadError ? (
        <div className="flex items-center gap-3">
          <p role="alert" className="min-w-0 flex-1 text-caption font-medium text-danger">
            기능별 동의를 불러오지 못했어요. 잠시 후 다시 시도해 주세요
          </p>
          <Button variant="secondary" size="sm" onClick={features.retry}>
            다시 시도
          </Button>
        </div>
      ) : null}
      {features.errorMessage ? (
        <p role="alert" className="text-caption font-medium text-danger">
          {features.errorMessage}
        </p>
      ) : null}
    </div>
  );
}

// 동의한 상태이거나(철회할 수 있음) 철회하는 중이거나, 상태를 읽지 못해 다시 시도해야 할 때 보인다.
function isWithdrawable(consent: OptionalConsent): boolean {
  return consent.agreed === true || consent.isChanging || Boolean(consent.loadErrorMessage);
}

// 기능별 동의 한 줄. 철회하면 인증·설문·추천이 지워지거나 끝나므로 결과를 보인 뒤 한 번 더 묻는다.
function FeatureConsentRow({ type, isChanging, onWithdraw }: { type: FeatureConsentType; isChanging: boolean; onWithdraw(): void }) {
  const [asking, setAsking] = useState(false);
  const [docOpen, setDocOpen] = useState(false);
  const docId = useId();
  const item = FEATURE_CONSENTS[type];

  return (
    <div role="group" aria-label={item.label} className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-body font-semibold text-fg-strong">{item.label}</p>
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
        {asking ? null : (
          <Button size="sm" variant="secondary" disabled={isChanging} onClick={() => setAsking(true)}>
            철회
          </Button>
        )}
      </div>
      {asking ? (
        <div className="flex flex-col gap-2">
          <p role="alert" className="text-body-sm break-keep text-fg-body">
            {item.withdrawNotice}
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={isChanging} onClick={() => setAsking(false)}>
              취소
            </Button>
            <Button size="sm" disabled={isChanging} onClick={onWithdraw}>
              철회하기
            </Button>
          </div>
        </div>
      ) : null}
      {docOpen ? (
        <div id={docId}>
          <PolicyDocument doc={item.doc} />
        </div>
      ) : null}
    </div>
  );
}

interface ConsentRow {
  id: string;
  label: string;
  doc: PolicyDoc | undefined;
  consent: OptionalConsent;
}

function OptionalConsentRow({ row: { label, doc, consent } }: { row: ConsentRow }) {
  const [docOpen, setDocOpen] = useState(false);
  const docId = useId();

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
      {docOpen && doc ? (
        <div id={docId}>
          <PolicyDocument doc={doc} />
        </div>
      ) : null}
    </div>
  );
}
