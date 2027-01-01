import { findConsentItem, TermsChecklist, TermsSheet, useTermsAgreement } from '@features/terms';
import { Button, StepFormLayout } from '@shared/ui';

import { OnboardingWithdraw } from './OnboardingWithdraw';
import { useAdvanceStage } from './useAdvanceStage';
import { useQueryOverlay } from '../useQueryOverlay';

// ON-02 약관 동의. 약관 시트는 ?doc=키로 연다. 제출 후 다음 화면은 다시 판정한 가입 단계가 정한다.
export default function TermsPage() {
  const advance = useAdvanceStage();
  const terms = useTermsAgreement({ onSubmitted: advance });
  const sheet = useQueryOverlay('doc');
  const openItem = findConsentItem(sheet.value);

  return (
    <>
      <StepFormLayout
        headerAction={<OnboardingWithdraw disabled={terms.isSubmitting} />}
        title={
          <>
            서비스 이용을 위해
            <br />
            약관에 동의해 주세요
          </>
        }
        description="필수 항목에 동의해야 가입할 수 있어요"
        footer={
          <div className="flex flex-col gap-2">
            {terms.error ? (
              <p role="alert" className="text-center text-caption font-medium text-coral-600">
                {terms.error.message}
              </p>
            ) : null}
            <Button
              size="lg"
              fullWidth
              disabled={!terms.canSubmit}
              loading={terms.isSubmitting}
              onClick={() => void terms.submit()}
            >
              동의하고 계속하기
            </Button>
          </div>
        }
      >
        <TermsChecklist
          items={terms.items}
          state={terms.state}
          allAgreed={terms.allAgreed}
          onToggleAll={terms.toggleAll}
          onToggle={terms.toggle}
          onView={sheet.open}
        />
      </StepFormLayout>
      <TermsSheet
        item={openItem}
        onClose={sheet.close}
        onAgree={(key) => {
          terms.agreeFromSheet(key);
          sheet.close();
        }}
      />
    </>
  );
}
