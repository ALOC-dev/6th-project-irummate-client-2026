import { useCallback, useEffect, useState } from 'react';

import type { BasicInfoForm } from '../model/basicInfoSchema';
import {
  basicInfoDraftStorage,
  toRestoredPhoneVerification,
  toStoredPhoneVerification,
} from '../model/basicInfoDraft';
import type { PhoneVerificationState } from '../model/phoneVerification';

export interface RestoredBasicInfo {
  form: BasicInfoForm;
  verification: PhoneVerificationState;
}

// 화면을 열 때 한 번: 이 사용자가 인증하다 앱이 끝났으면 그때의 입력값과 인증 진행을 돌려준다.
export function useRestoredBasicInfo(userId: string | null): RestoredBasicInfo | null {
  const [restored] = useState(() => {
    const draft = userId ? basicInfoDraftStorage.read(userId, Date.now()) : null;
    return draft ? { form: draft.form, verification: toRestoredPhoneVerification(draft.verification) } : null;
  });
  return restored;
}

export interface UseKeepBasicInfoDraftOptions {
  userId: string | null;
  form: BasicInfoForm;
  // usePhoneVerification의 snapshot
  verification: PhoneVerificationState;
}

// 인증을 시작한 뒤로는 입력값과 인증 진행을 기기에 남기고, 인증을 시작하기 전 상태로 돌아가면 지운다.
// 돌려준 함수는 저장에 성공했을 때 부른다(다음 화면으로 넘어가면 이 화면의 상태가 사라져 스스로 지우지 못한다).
export function useKeepBasicInfoDraft({ userId, form, verification }: UseKeepBasicInfoDraftOptions): () => void {
  useEffect(() => {
    if (!userId) return;
    const stored = toStoredPhoneVerification(verification);
    if (stored) basicInfoDraftStorage.write({ userId, form, verification: stored });
    else basicInfoDraftStorage.clear();
  }, [userId, form, verification]);

  return useCallback(() => basicInfoDraftStorage.clear(), []);
}

// 탈퇴처럼 이 화면 밖에서 지워야 할 때
export function clearBasicInfoDraft(): void {
  basicInfoDraftStorage.clear();
}
