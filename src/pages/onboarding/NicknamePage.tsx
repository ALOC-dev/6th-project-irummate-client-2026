import { useNavigate } from 'react-router';
import { useState } from 'react';

import { paths } from '@app/router/paths';
import { nicknameProgress, useSession } from '@features/auth';
import { isNicknameReady, NicknameInput, normalizeNickname, roParticle, useMyProfile, useSaveNickname } from '@features/profile';
import { BottomSheet, Button, StepFormLayout } from '@shared/ui';

import { useAdvanceStage } from './useAdvanceStage';

// ON-06 닉네임(2/3). 기본 정보 다음에 늘 나오는 필수 단계이고, 가입을 마치기 전까지(인증 단계 포함) 다시 고칠 수 있다.
// 끝냈는지는 소개 화면처럼 이 기기에 표시한다(서버는 가입 때 카카오 닉네임을 넣어 두어 비어 있는지로 알 수 없음).
export default function NicknamePage() {
  const { user } = useSession();
  const userId = user?.id ?? '';
  // 이 기기에서 이미 정했으면(인증 단계에서 고치러 옴) 저장된 닉네임을 채운다. 처음이면 빈 칸이다.
  const completed = userId !== '' && nicknameProgress.isCompleted(userId);
  const profile = useMyProfile();

  if (completed && profile.isPending) return null;
  const initial = completed ? (profile.data?.nickname ?? '') : '';
  return <NicknameForm key={initial} userId={userId} initial={initial} editing={user?.stage === 'certification'} />;
}

function NicknameForm({ userId, initial, editing }: { userId: string; initial: string; editing: boolean }) {
  const navigate = useNavigate();
  const advance = useAdvanceStage();
  const [value, setValue] = useState(initial);
  const [confirming, setConfirming] = useState(false);
  const [shakeCount, setShakeCount] = useState(0);
  const { save, isSaving, error, clearError } = useSaveNickname({
    onSaved: async () => {
      nicknameProgress.markCompleted(userId);
      await advance();
    },
  });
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
      step={{ current: 2, total: 3 }}
      eyebrow="닉네임"
      title="이룸매이트에서 쓸 이름을 정해 주세요"
      description="가입을 마친 뒤에는 바꿀 수 없어요"
      // 앞 단계(기본 정보)로 돌아가 고칠 수 있다.
      onBack={() => void navigate(paths.onboarding.profile)}
      backLabel="기본 정보 고치기"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      footer={
        <Button type="submit" size="lg" fullWidth disabled={!ready}>
          {editing ? '저장' : '다음'}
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
        description="가입을 마친 뒤에는 바꿀 수 없어요"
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
