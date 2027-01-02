import { useCallback, useState } from 'react';

import { useSession } from '@features/auth';
import {
  BasicInfoFields,
  EMPTY_BASIC_INFO,
  isBasicInfoComplete,
  useKeepBasicInfoDraft,
  useMyProfile,
  usePhoneVerification,
  useRestoredBasicInfo,
  useSaveBasicInfo,
  validateBasicInfo,
  type BasicInfoForm,
} from '@features/profile';
import { Button, StepFormLayout } from '@shared/ui';

import { OnboardingWithdraw } from './OnboardingWithdraw';
import { useAdvanceStage } from './useAdvanceStage';

// ON-04 기본 정보(1/2). 처음이면 등록하고, 인증 단계에서 돌아왔으면 저장된 값을 채워 바뀐 칸만 고친다(ADR 0011).
export default function ProfileSetupPage() {
  const { user } = useSession();
  const editing = user?.stage === 'certification';
  const profile = useMyProfile();

  if (editing && profile.isPending) return null;
  const initial = editing ? (profile.data?.basicInfo ?? null) : null;
  // 불러온 값이 바뀌면 입력칸을 새로 채운다.
  return (
    <ProfileSetupForm key={initial ? 'edit' : 'new'} initial={initial} editing={editing} userId={user?.id ?? null} />
  );
}

interface ProfileSetupFormProps {
  initial: BasicInfoForm | null;
  editing: boolean;
  userId: string | null;
}

function ProfileSetupForm({ initial, editing, userId }: ProfileSetupFormProps) {
  const advance = useAdvanceStage();
  // 문자 앱에 다녀오는 사이 앱이 끝났다가 다시 열렸으면 그때의 입력값과 인증 진행을 되살린다(ADR 0029 결정 11).
  const restored = useRestoredBasicInfo(userId);
  const [form, setForm] = useState<BasicInfoForm>(restored?.form ?? initial ?? EMPTY_BASIC_INFO);
  // 고치러 왔는데 저장된 번호 그대로면 다시 인증하지 않는다.
  const phoneVerification = usePhoneVerification({
    phoneNumber: form.phoneNumber,
    savedPhoneNumber: initial?.phoneNumber ?? null,
    restored: restored?.verification ?? null,
  });
  const { clear: clearPhoneVerification, invalidate: invalidatePhoneVerification } = phoneVerification;
  const discardDraft = useKeepBasicInfoDraft({ userId, form, verification: phoneVerification.snapshot });
  const { save, isSaving, error, fieldErrors } = useSaveBasicInfo({
    initial,
    onSaved: useCallback(async () => {
      discardDraft();
      await advance();
      // 인증 ID는 서버에서 한 번만 쓰이므로 저장에 성공하면 지운다(다음 화면으로 넘어간 뒤라 깜박이지 않는다).
      clearPhoneVerification();
    }, [advance, clearPhoneVerification, discardDraft]),
    onPhoneVerificationRequired: invalidatePhoneVerification,
    // 인증한 뒤 다른 계정이 같은 번호를 먼저 저장함: 완료 표시를 지우고 번호를 바꾸라고 안내한다.
    onPhoneNumberInUse: useCallback(() => invalidatePhoneVerification('phoneInUse'), [invalidatePhoneVerification]),
  });
  // 전화번호 인증을 마쳐야 다음 단계로 간다.
  const canSubmit = isBasicInfoComplete(form) && phoneVerification.view.ready;
  const errors = { ...fieldErrors, ...validateBasicInfo(form) };
  // 서버 오류가 칸에 묶이지 않았을 때만 아래에 문구를 보인다.
  const formError = error && Object.keys(fieldErrors).length === 0 ? error.message : null;

  return (
    <StepFormLayout
      step={{ current: 1, total: 2 }}
      headerAction={<OnboardingWithdraw disabled={isSaving} />}
      eyebrow="기본 정보"
      descriptionInfo
      description={
        <>
          본인의 정보를 정확하게 입력해주세요.
          <br />
          고의적인 오입력은 제재의 대상이 될 수 있습니다.
        </>
      }
      // 화면 안 뒤로가기 버튼은 두지 않는다(처음 입력·인증에서 고치러 온 경우 모두).
      // 인증에서 온 경우에 뒤로가기가 다음 단계(인증)로 가는 것처럼 보여 헷갈렸기 때문이다. Android 뒤로가기 버튼은 기록대로 동작한다.
      onSubmit={(event) => {
        event.preventDefault();
        if (canSubmit) void save(form, phoneVerification.view.verificationId);
      }}
      footer={
        <div className="flex flex-col gap-2">
          {formError ? (
            <p role="alert" className="text-center text-caption font-medium text-coral-600">
              {formError}
            </p>
          ) : null}
          <Button type="submit" size="lg" fullWidth disabled={!canSubmit} loading={isSaving}>
            {editing ? '저장' : '다음'}
          </Button>
        </div>
      }
    >
      <BasicInfoFields
        value={form}
        onChange={setForm}
        errors={errors}
        phoneVerification={phoneVerification}
        disabled={isSaving}
      />
    </StepFormLayout>
  );
}
