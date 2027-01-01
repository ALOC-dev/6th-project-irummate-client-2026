import { useState } from 'react';

import { useConfirmAge } from '@features/auth';
import { AGE_CONFIRMATION_DOC, AGE_CONFIRMATION_TEXT, PolicyDocument } from '@features/terms';
import { AppError, isAppError } from '@shared/api';
import { Button, Icon, StepFormLayout } from '@shared/ui';

import { OnboardingWithdraw } from './OnboardingWithdraw';
import { useAdvanceStage } from './useAdvanceStage';

// 만 14세 확인 기록이 없는 기존 회원(서버 단계 AGE_CONFIRMATION)이 한 번 확인한다(이슈 #160, ADR 0024).
// 확인하면 세션을 다시 확인하고 첫 화면('/')으로 보내, 원래 가입 단계(홈·약관 재동의 등)가 다음 화면을 정한다.
export default function AgeConfirmationPage() {
  const advance = useAdvanceStage();
  const { confirm, isConfirming } = useConfirmAge();
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<AppError | null>(null);

  const submit = async () => {
    if (!checked) return;
    setError(null);
    try {
      await confirm();
      await advance();
    } catch (caught) {
      setError(isAppError(caught) ? caught : new AppError({ kind: 'server' }));
    }
  };

  return (
    <StepFormLayout
      headerAction={<OnboardingWithdraw disabled={isConfirming} />}
      title={
        <>
          만 14세 이상인지
          <br />
          확인해 주세요
        </>
      }
      description="이룸매이트는 만 14세 이상부터 이용할 수 있어요"
      footer={
        <div className="flex flex-col gap-2">
          {error ? (
            <p role="alert" className="text-center text-caption font-medium text-coral-600">
              {error.message}
            </p>
          ) : null}
          <Button size="lg" fullWidth disabled={!checked || isConfirming} loading={isConfirming} onClick={() => void submit()}>
            확인
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <PolicyDocument doc={AGE_CONFIRMATION_DOC} />
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          onClick={() => setChecked((value) => !value)}
          className="flex w-full items-center gap-2.5 rounded-control px-1 py-1 text-left focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
        >
          <Icon
            name={checked ? 'check-circle' : 'circle'}
            className={['size-6 shrink-0 transition-colors', checked ? 'text-primary' : 'text-ink-300'].join(' ')}
          />
          <span className="text-body font-semibold break-keep text-fg-strong">{AGE_CONFIRMATION_TEXT}</span>
        </button>
      </div>
    </StepFormLayout>
  );
}
