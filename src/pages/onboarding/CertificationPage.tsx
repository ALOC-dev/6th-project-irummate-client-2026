import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';

import { paths } from '@app/router/paths';
import {
  ProofExampleSheet,
  ProofPrivacyNote,
  ProofUploader,
  toVerificationView,
  useSubmitProof,
  useVerificationStatus,
} from '@features/verification';
import { Button, StepFormLayout, Toast } from '@shared/ui';

import { proofExampleSeen } from './proofExampleSeen';
import { useAdvanceStage } from './useAdvanceStage';
import { useQueryOverlay } from '../useQueryOverlay';

const SUBMITTED_MESSAGE = '인증 요청을 보냈어요. 끝나면 알려드릴게요';

// ON-05 기숙사 인증(2/2). 예시 시트는 ?example=1이고, 이 기기에서 처음 들어오면 자동으로 연다.
// 요청이 끝나면 토스트를 보인 뒤 단계를 다시 판정한다(심사 중 → 홈).
export default function CertificationPage() {
  const navigate = useNavigate();
  const advance = useAdvanceStage();
  const example = useQueryOverlay('example');
  const verification = useVerificationStatus();
  const view = toVerificationView(verification.status ?? 'NONE');
  const [file, setFile] = useState<File | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const proof = useSubmitProof({ onSubmitted: () => setSubmitted(true) });
  const openExample = example.open;

  useEffect(() => {
    if (proofExampleSeen.get()) return;
    proofExampleSeen.mark();
    openExample('1');
    // 첫 진입에 한 번만 연다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const busy = proof.isSubmitting || submitted;

  return (
    <>
      <StepFormLayout
        step={{ current: 2, total: 2 }}
        eyebrow="기숙사 인증"
        title="합격 화면을 올려주세요"
        description={
          <>
            대학 행정 페이지에서 내 이름이 보이는
            <br />
            기숙사 합격 화면을 캡처해 주세요
          </>
        }
        onBack={() => void navigate(paths.onboarding.profile)}
        backLabel="기본 정보 고치기"
        footer={
          <Button
            size="lg"
            fullWidth
            disabled={!file || busy}
            loading={proof.isSubmitting}
            onClick={() => file && void proof.submit(file)}
          >
            {view.buttonLabel}
          </Button>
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
          className="inline-flex items-center gap-1 self-start rounded-control py-1 text-body-sm font-semibold text-fg-link focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
        >
          예시 다시 보기
        </button>
        <ProofPrivacyNote />
      </StepFormLayout>
      <ProofExampleSheet open={example.value === '1'} onClose={example.close} />
      <Toast open={submitted} onDismiss={() => void advance()}>
        {SUBMITTED_MESSAGE}
      </Toast>
    </>
  );
}
