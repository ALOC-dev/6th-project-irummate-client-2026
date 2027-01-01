import { useState } from 'react';

import { isNicknameReady, NicknameInput, normalizeNickname, roParticle, useSaveNickname } from '@features/profile';
import { BottomSheet, Button, StepFormLayout } from '@shared/ui';

import { OnboardingWithdraw } from './OnboardingWithdraw';
import { useAdvanceStage } from './useAdvanceStage';

const LOCKED_NOTICE = '한 번 정하면 변경할 수 없어요.';

// ON-06 닉네임. 기숙사 인증(요청 또는 건너뛰기) 다음의 마지막 가입 단계이고, 단계 표시(n/2)에는 넣지 않는다.
// 확인 시트에서 "좋아요"를 눌러 저장되면 확정이라 다시 고칠 수 없고, 앞 단계로 돌아가는 버튼도 두지 않는다.
// 정했는지는 서버 닉네임 값(null이면 미완료)으로 판정한다.
export default function NicknamePage() {
  const advance = useAdvanceStage();
  const [value, setValue] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [shakeCount, setShakeCount] = useState(0);
  const { save, isSaving, error, clearError } = useSaveNickname({ onSaved: advance });
  const ready = isNicknameReady(value) && !error;
  const nickname = normalizeNickname(value);
  const confirmTitle = `‘${nickname}’${roParticle(nickname)} 정할까요?`;

  // 다음(또는 Enter): 보낼 수 있으면 한 번 더 묻고, 아니면 입력칸을 흔든다.
  const submit = () => {
    if (ready) setConfirming(true);
    else setShakeCount((count) => count + 1);
  };
  // 서버가 거절하면(중복 등) 시트를 닫고 입력칸 아래에 문구를 보인다. 성공하면 다음 단계로 넘어간다.
  const confirm = async () => {
    await save(value);
    setConfirming(false);
  };

  return (
    <StepFormLayout
      headerAction={<OnboardingWithdraw disabled={isSaving} />}
      eyebrow="닉네임"
      descriptionInfo
      description={LOCKED_NOTICE}
      fillBody
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      footer={
        <Button type="submit" size="lg" fullWidth disabled={!ready}>
          다음
        </Button>
      }
    >
      <NicknameInput
        value={value}
        serverError={error}
        disabled={isSaving}
        shakeCount={shakeCount}
        onEnter={submit}
        onChange={(next) => {
          setValue(next);
          if (error) clearError();
        }}
      />
      {/* 머리글(왼쪽 정렬 제목·×)을 빼고 제목·안내를 가운데에 둔다. 닫기는 "다시 입력"과 바깥 영역 누르기. */}
      <BottomSheet
        open={confirming}
        title={confirmTitle}
        hideHeader
        onClose={() => {
          if (!isSaving) setConfirming(false);
        }}
      >
        <div className="text-center">
          <h2 className="m-0 text-title-2 font-bold tracking-irum-tight break-keep text-fg-strong">{confirmTitle}</h2>
          <p className="m-0 mt-1.5 text-body-sm text-fg-muted">{LOCKED_NOTICE}</p>
        </div>
        <div className="mt-5 grid grid-cols-[1fr_1.4fr] gap-2">
          <Button size="lg" variant="secondary" disabled={isSaving} onClick={() => setConfirming(false)}>
            다시 입력
          </Button>
          <Button size="lg" loading={isSaving} loadingLabel="저장하는 중" onClick={() => void confirm()}>
            좋아요
          </Button>
        </div>
      </BottomSheet>
    </StepFormLayout>
  );
}
