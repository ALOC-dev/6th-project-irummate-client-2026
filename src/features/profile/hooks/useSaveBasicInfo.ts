import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';

import { AppError, isAppError } from '@shared/api';

import { createDetails, getProfile, updateDetails } from '../api/profileApi';
import { PHONE_VERIFICATION_ERROR_CODES } from '../model/phoneVerification';
import { isBasicInfoComplete, type BasicInfoErrors, type BasicInfoForm, type Gender } from '../model/basicInfoSchema';
import {
  PROFILE_ERROR_CODES,
  toBasicInfoErrors,
  toDetailsCreateRequest,
  toDetailsUpdateRequest,
} from '../model/profileMapper';
import { profileQueryKeys } from './useMyProfile';

export interface UseSaveBasicInfoOptions {
  // 서버에 이미 있는 기본 정보. null이면 처음 등록(POST), 있으면 바뀐 칸만 수정(PATCH)한다.
  // 있는 경우는 가입 중 인증 단계에서 돌아왔을 때뿐이다(MY는 조회만). 그때는 성별도 바꿀 수 있다.
  initial: BasicInfoForm | null;
  // 저장이 끝난 뒤 부른다. 가입 화면이 세션 재확인(auth의 useRevalidateSession)을 넘긴다.
  // feature끼리 import하지 않으므로 페이지가 잇는다.
  onSaved(): Promise<unknown> | void;
  // 저장이 403 PHONE_VERIFICATION_REQUIRED로 거절됐을 때(인증 만료·번호 불일치). 화면이 인증을 처음부터 다시 하게 한다.
  // 이때는 오류(error·fieldErrors)를 남기지 않는다. 안내는 전화번호 인증 문구가 맡는다.
  onPhoneVerificationRequired?(): void;
  // 저장이 409 PHONE_NUMBER_ALREADY_IN_USE로 거절됐을 때(인증한 뒤 다른 계정이 같은 번호를 먼저 저장함).
  // 넘기면 오류를 남기지 않고 이것만 부른다. 안내는 전화번호 인증 문구가 맡아, 번호를 고치면 사라진다.
  // 넘기지 않으면 전화번호 칸 오류(fieldErrors.phoneNumber)로 보인다.
  onPhoneNumberInUse?(): void;
}

export interface SaveBasicInfo {
  // verificationId: 전화번호 문자 인증 ID. 처음 등록과 번호를 바꾸는 수정에 함께 보낸다.
  save(form: BasicInfoForm, verificationId?: string | null): Promise<void>;
  isSaving: boolean;
  error: AppError | null;
  // 서버 검증 실패를 입력칸 옆에 보일 문구
  fieldErrors: BasicInfoErrors;
}

async function patchChangedFields(
  before: BasicInfoForm,
  after: BasicInfoForm,
  verificationId: string | null,
): Promise<void> {
  const request = toDetailsUpdateRequest(before, after, verificationId);
  if (request) await updateDetails(request);
}

// 서버에 저장한다. 처음 등록이 "이미 있음"(409)으로 거절되면 성공으로 넘기지 않고,
// 서버에 저장된 값을 다시 받아 지금 입력한 값과 다른 칸만 수정(PATCH)으로 보낸다.
// 저장된 값을 못 불러온 채 들어왔거나 다른 기기에서 먼저 등록한 경우에도 입력한 값이 사라지지 않는다.
// 다시 받는 데 실패하면 오류로 남긴다.
async function submit(
  form: BasicInfoForm & { gender: Gender },
  initial: BasicInfoForm | null,
  verificationId: string | null,
): Promise<void> {
  if (initial !== null) return patchChangedFields(initial, form, verificationId);
  try {
    await createDetails(toDetailsCreateRequest(form, verificationId));
  } catch (caught) {
    if (!isAppError(caught) || caught.code !== PROFILE_ERROR_CODES.detailsAlreadyExists) throw caught;
    const { basicInfo } = await getProfile();
    if (basicInfo === null) throw caught;
    await patchChangedFields(basicInfo, form, verificationId);
  }
}

export function useSaveBasicInfo({
  initial,
  onSaved,
  onPhoneVerificationRequired,
  onPhoneNumberInUse,
}: UseSaveBasicInfoOptions): SaveBasicInfo {
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [fieldErrors, setFieldErrors] = useState<BasicInfoErrors>({});
  // 같은 렌더 안에서 두 번 눌러도 막는다. 상태 값(isSaving)은 다음 렌더에야 바뀌어 둘 다 통과한다.
  const inFlight = useRef(false);

  const save = useCallback(
    async (form: BasicInfoForm, verificationId: string | null = null) => {
      if (!isBasicInfoComplete(form) || inFlight.current) return;
      inFlight.current = true;
      setIsSaving(true);
      setError(null);
      setFieldErrors({});
      try {
        try {
          await submit(form, initial, verificationId);
        } catch (caught) {
          const appError = isAppError(caught) ? caught : new AppError({ kind: 'server' });
          if (appError.code === PHONE_VERIFICATION_ERROR_CODES.required && onPhoneVerificationRequired) {
            onPhoneVerificationRequired();
            return;
          }
          if (appError.code === PHONE_VERIFICATION_ERROR_CODES.phoneInUse && onPhoneNumberInUse) {
            onPhoneNumberInUse();
            return;
          }
          setError(appError);
          setFieldErrors(toBasicInfoErrors(appError));
          return;
        }
        await queryClient.invalidateQueries({ queryKey: profileQueryKeys.me() });
        await onSaved();
      } finally {
        inFlight.current = false;
        setIsSaving(false);
      }
    },
    [initial, onSaved, onPhoneVerificationRequired, onPhoneNumberInUse, queryClient],
  );

  return { save, isSaving, error, fieldErrors };
}
