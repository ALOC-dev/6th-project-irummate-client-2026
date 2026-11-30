import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { AppError, isAppError } from '@shared/api';

import { createDetails, updateDetails } from '../api/profileApi';
import { isBasicInfoComplete, type BasicInfoErrors, type BasicInfoForm } from '../model/basicInfoSchema';
import {
  PROFILE_ERROR_CODES,
  toBasicInfoErrors,
  toDetailsCreateRequest,
  toDetailsUpdateRequest,
} from '../model/profileMapper';
import { profileQueryKeys } from './useMyProfile';

export interface UseSaveBasicInfoOptions {
  // 서버에 이미 있는 기본 정보. null이면 처음 등록(POST), 있으면 바뀐 칸만 수정(PATCH)한다.
  initial: BasicInfoForm | null;
  // 가입 중(인증 요청 전)에 돌아왔을 때만 true. MY에서는 false라 성별을 보내지 않는다.
  genderEditable: boolean;
  // 저장이 끝난 뒤 부른다. 가입 화면은 세션 재확인(auth의 useRevalidateSession)을, MY는 시트 닫기를 넘긴다.
  // feature끼리 import하지 않으므로 페이지가 잇는다.
  onSaved(): Promise<unknown> | void;
}

export interface SaveBasicInfo {
  save(form: BasicInfoForm): Promise<void>;
  isSaving: boolean;
  error: AppError | null;
  // 서버 검증 실패를 입력칸 옆에 보일 문구
  fieldErrors: BasicInfoErrors;
}

export function useSaveBasicInfo({ initial, genderEditable, onSaved }: UseSaveBasicInfoOptions): SaveBasicInfo {
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [fieldErrors, setFieldErrors] = useState<BasicInfoErrors>({});

  const save = useCallback(
    async (form: BasicInfoForm) => {
      if (!isBasicInfoComplete(form) || isSaving) return;
      setIsSaving(true);
      setError(null);
      setFieldErrors({});
      try {
        if (initial === null) {
          await createDetails(toDetailsCreateRequest(form));
        } else {
          const request = toDetailsUpdateRequest(initial, form, { genderEditable });
          if (request) await updateDetails(request);
        }
      } catch (caught) {
        // 다른 기기에서 이미 등록한 경우는 오류로 보이지 않고 단계를 다시 판정한다.
        const alreadyExists = isAppError(caught) && caught.code === PROFILE_ERROR_CODES.detailsAlreadyExists;
        if (!alreadyExists) {
          const appError = isAppError(caught) ? caught : new AppError({ kind: 'server' });
          setError(appError);
          setFieldErrors(toBasicInfoErrors(appError));
          setIsSaving(false);
          return;
        }
      }
      try {
        await queryClient.invalidateQueries({ queryKey: profileQueryKeys.me() });
        await onSaved();
      } finally {
        setIsSaving(false);
      }
    },
    [initial, genderEditable, isSaving, onSaved, queryClient],
  );

  return { save, isSaving, error, fieldErrors };
}
