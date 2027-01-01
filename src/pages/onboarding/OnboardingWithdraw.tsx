import { useState } from 'react';

import { useWithdraw } from '@features/auth';
import { forgetRegisteredDevice } from '@features/notification';
import { clearBasicInfoDraft } from '@features/profile';
import { Button, Toast } from '@shared/ui';

import { WithdrawConfirmSheet } from '../my/WithdrawConfirmSheet';
import { useQueryOverlay } from '../useQueryOverlay';

const WITHDRAW_FAILED = '탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요';

// 가입 화면의 회원탈퇴 버튼과 확인 시트(?confirm=withdraw). 가입을 마치기 전에는 MY를 열 수 없어 여기서도 계정을 지울 수 있게 한다(ADR 0027).
// 탈퇴한 뒤 로그인 화면으로 가는 것은 가드가 한다. disabled: 화면이 저장하거나 보내는 중.
export function OnboardingWithdraw({ disabled = false }: { disabled?: boolean }) {
  const confirm = useQueryOverlay('confirm');
  const { withdraw, isPending } = useWithdraw();
  const [failed, setFailed] = useState(false);

  const confirmWithdraw = async () => {
    try {
      await withdraw();
      forgetRegisteredDevice();
      // 기본 정보 화면에서 남긴 임시 입력값(전화번호·학번 포함)을 지운다.
      clearBasicInfoDraft();
    } catch {
      setFailed(true);
    }
  };

  return (
    <>
      <Button variant="ghost" size="sm" className="shrink-0 text-fg-muted" disabled={disabled} onClick={() => confirm.open('withdraw')}>
        회원탈퇴
      </Button>
      <WithdrawConfirmSheet
        open={confirm.value === 'withdraw'}
        isPending={isPending}
        onCancel={confirm.close}
        onConfirm={() => void confirmWithdraw()}
      />
      <Toast open={failed} onDismiss={() => setFailed(false)}>
        {WITHDRAW_FAILED}
      </Toast>
    </>
  );
}
