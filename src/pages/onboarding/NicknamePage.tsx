import { useState } from 'react';

import { isNicknameReady, NicknameInput, normalizeNickname, roParticle, useSaveNickname } from '@features/profile';
import { BottomSheet, Button, StepFormLayout } from '@shared/ui';

import { useAdvanceStage } from './useAdvanceStage';

const LOCKED_NOTICE = '정한 뒤에는 바꿀 수 없어요';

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
      eyebrow="닉네임"
      title="이룸매이트에서 쓸 이름을 정해 주세요"
      description={LOCKED_NOTICE}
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
      <BottomSheet
        open={confirming}
        title={`‘${nickname}’${roParticle(nickname)} 정할까요?`}
        description={LOCKED_NOTICE}
        onClose={() => {
          if (!isSaving) setConfirming(false);
        }}
        footer={
          <div className="grid grid-cols-[1fr_1.4fr] gap-2">
            <Button size="lg" variant="secondary" disabled={isSaving} onClick={() => setConfirming(false)}>
              다시 입력
            </Button>
            <Button size="lg" loading={isSaving} loadingLabel="저장하는 중" onClick={() => void confirm()}>
              좋아요
            </Button>
          </div>
        }
      >
        <img src="/brand/avatars/origin.webp" alt="" width={84} height={83} className="mx-auto block h-auto w-[84px] select-none" draggable={false} />
      </BottomSheet>
    </StepFormLayout>
  );
}
