import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { paths } from '@app/router/paths';
import { certificationSkipProgress, useSession } from '@features/auth';
import {
  ProofExampleSheet,
  ProofPrivacyNote,
  ProofUploader,
  toVerificationView,
  useSubmitProof,
  useVerificationStatus,
} from '@features/verification';
import { FEATURE_CONSENTS, FeatureConsentPanel, useFeatureConsents } from '@features/terms';
import { BottomSheet, Button, StepFormLayout, Toast } from '@shared/ui';

import { OnboardingWithdraw } from './OnboardingWithdraw';
import { proofExampleSeen } from './proofExampleSeen';
import { SkipCertificationSheet } from './SkipCertificationSheet';
import { useAdvanceStage } from './useAdvanceStage';
import { useQueryOverlay } from '../useQueryOverlay';

const SUBMITTED_MESSAGE = '인증 요청을 보냈어요. 끝나면 알려드릴게요';

// ON-05 기숙사 인증(2/2). 예시 시트는 ?example=1이고, 이 기기에서 처음 들어오면 자동으로 연다.
// 요청이 끝나면 토스트를 보인 뒤 단계를 다시 판정한다(가입 중이면 닉네임, 가입을 마쳤으면 심사 중 → 홈).
// 가입 중에는 건너뛸 수 있다(안내 시트는 ?skip=1). 가입을 마친 뒤 매칭에서 다시 열면 단계 표시·건너뛰기 없이 인증만 한다.
export default function CertificationPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useSession();
  const advance = useAdvanceStage();
  // 건너뛰거나 요청하면 이 화면이 떠 있는 동안 단계가 바뀐다. 모양이 중간에 바뀌지 않게 처음 값을 쓴다.
  const [signingUp] = useState(user?.stage === 'certification');
  const [hasOrigin] = useState(location.key !== 'default');
  const example = useQueryOverlay('example');
  const skipSheet = useQueryOverlay('skip');
  const [skipping, setSkipping] = useState(false);
  const verification = useVerificationStatus();
  const view = toVerificationView(verification.status ?? 'NONE');
  const [file, setFile] = useState<File | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const proof = useSubmitProof({ onSubmitted: () => setSubmitted(true) });
  const openExample = example.open;
  // 인증 자료 수집·이용 동의(CERTIFICATION_COLLECTION)가 있어야 서버가 업로드 주소를 준다. 없으면 동의 시트(?consent=1)를 먼저 연다.
  const consents = useFeatureConsents();
  const consentSheet = useQueryOverlay('consent');
  const [sendAfterConsent, setSendAfterConsent] = useState(false);
  const consentAgreed = consents.states?.CERTIFICATION_COLLECTION.agreed ?? false;
  const request = () => {
    if (!file) return;
    if (consentAgreed) void proof.submit(file);
    else consentSheet.open('1');
  };
  // 시트의 주소 기록을 먼저 닫고 나서 보낸다. 보낸 뒤에는 화면이 넘어가므로 기록이 남으면 뒤로가기가 어긋난다.
  const consentSheetOpen = consentSheet.value === '1';
  const closeConsentSheet = consentSheet.close;
  // 시트가 아직 열려 있는지. 동의를 저장하는 중에 사용자가 시트를 닫았으면 또 닫거나(앞 화면으로 나감) 사진을 보내지 않는다.
  const consentWaiting = useRef(false);
  useEffect(() => {
    consentWaiting.current = consentSheetOpen;
  }, [consentSheetOpen]);
  const continueWithConsent = useCallback(() => {
    if (!consentWaiting.current) return;
    consentWaiting.current = false;
    // 사진 없이 열린 시트(주소로 바로 엶)였으면 닫기만 한다. 나중에 고른 사진이 저절로 보내지면 안 된다.
    if (file) setSendAfterConsent(true);
    closeConsentSheet();
  }, [file, closeConsentSheet]);
  // 동의 상태를 읽기 전에 눌러 시트가 열렸는데 이미 동의한 상태였으면 받을 것이 없으므로 이어서 보낸다.
  useEffect(() => {
    if (consentSheetOpen && consentAgreed) continueWithConsent();
  }, [consentSheetOpen, consentAgreed, continueWithConsent]);
  // 다른 기기에서 철회해 서버가 막았으면 동의 상태를 다시 읽는다. 다시 누르면 동의 시트가 열린다.
  const consentRejected = proof.error?.code === 'CONSENT_REQUIRED';
  const refreshConsents = consents.retry;
  useEffect(() => {
    if (consentRejected) refreshConsents();
  }, [consentRejected, refreshConsents]);
  const submitProof = proof.submit;
  useEffect(() => {
    if (!sendAfterConsent || consentSheetOpen || !file) return;
    setSendAfterConsent(false);
    void submitProof(file);
  }, [sendAfterConsent, consentSheetOpen, file, submitProof]);

  useEffect(() => {
    if (proofExampleSeen.get()) return;
    proofExampleSeen.mark();
    openExample('1');
    // 첫 진입에 한 번만 연다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 시트의 주소 기록을 먼저 닫고 나서 이동한다. 그대로 이동하면 홈에서 뒤로 갔을 때 이 화면이 다시 열린다.
  const skip = () => {
    setSkipping(true);
    skipSheet.close();
  };
  const skipSheetOpen = signingUp && skipSheet.value === '1';
  const userId = user?.id;
  useEffect(() => {
    if (!skipping || skipSheetOpen) return;
    if (userId) certificationSkipProgress.markCompleted(userId);
    void advance();
  }, [skipping, skipSheetOpen, userId, advance]);

  // 매칭에서 왔으면 보던 화면으로, 주소로 바로 열었으면 매칭 탭으로.
  const backToMatch = () => {
    if (hasOrigin) void navigate(-1);
    else void navigate(paths.match, { replace: true });
  };

  const busy = proof.isSubmitting || submitted;

  return (
    <>
      <StepFormLayout
        {...(signingUp ? { step: { current: 2, total: 2 }, headerAction: <OnboardingWithdraw disabled={busy} /> } : {})}
        eyebrow="생활관 합격 인증"
        descriptionInfo
        description="대학 행정에서 생활관 합격 화면을 이름이 보이도록 캡처해 주세요."
        onBack={signingUp ? () => void navigate(paths.onboarding.profile) : backToMatch}
        backLabel={signingUp ? '기본 정보 고치기' : '뒤로'}
        footer={
          <div className="flex gap-2">
            {signingUp ? (
              <Button size="lg" variant="secondary" className="shrink-0" disabled={busy} onClick={() => skipSheet.open('1')}>
                건너뛰기
              </Button>
            ) : null}
            <Button
              size="lg"
              fullWidth
              disabled={!file || busy}
              loading={proof.isSubmitting}
              onClick={request}
            >
              {view.buttonLabel}
            </Button>
          </div>
        }
      >
        {view.showRejection ? (
          <p role="status" className="rounded-control bg-coral-100 px-4 py-3 text-body-sm font-medium text-coral-600">
            {verification.rejectionText}
          </p>
        ) : null}
        <ProofUploader file={file} onChange={setFile} disabled={busy} errorMessage={proof.errorMessage} />
        <button
          type="button"
          onClick={() => openExample('1')}
          className="-mx-2 inline-flex items-center gap-1 self-start rounded-control px-2 py-1 text-body-sm font-semibold text-fg-link transition-[background-color,transform] duration-[var(--duration-fast)] ease-irum-out active:scale-[var(--press-scale)] active:bg-primary-soft focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
        >
          예시 다시 보기
        </button>
        <ProofPrivacyNote />
      </StepFormLayout>
      <ProofExampleSheet open={example.value === '1'} onClose={example.close} />
      <BottomSheet open={consentSheetOpen} title={FEATURE_CONSENTS.CERTIFICATION_COLLECTION.doc.title} onClose={consentSheet.close}>
        <FeatureConsentPanel
          types={['CERTIFICATION_COLLECTION']}
          hideTitle
          onAgreed={continueWithConsent}
        />
      </BottomSheet>
      <SkipCertificationSheet open={skipSheetOpen} onClose={skipSheet.close} onSkip={skip} />
      <Toast open={submitted} onDismiss={() => void advance()}>
        {SUBMITTED_MESSAGE}
      </Toast>
    </>
  );
}
