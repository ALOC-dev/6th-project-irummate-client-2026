import { useCallback, useEffect, useState } from 'react';

import type { BasicInfoForm } from '../model/basicInfoSchema';
import {
  basicInfoDraftStorage,
  draftExpiresAt,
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

// 인증을 시작한 뒤로는 입력값과 인증 진행을 기기에 남긴다.
// 인증을 시작하기 전 상태이거나, 전화번호를 인증한 번호와 다르게 고쳤거나, 기한이 지났으면 지운다.
// 화면이 열려 있는 동안은 기한이 되는 시각에 지운다. 기한이 지난 뒤에 입력해도 다시 남기지 않는다.
// 돌려준 함수는 저장에 성공했을 때 부른다(다음 화면으로 넘어가면 이 화면의 상태가 사라져 스스로 지우지 못한다).
export function useKeepBasicInfoDraft({ userId, form, verification }: UseKeepBasicInfoDraftOptions): () => void {
  useEffect(() => {
    if (!userId) return undefined;
    const stored = toStoredPhoneVerification(verification, form.phoneNumber);
    const expiresAt = stored ? draftExpiresAt(stored) : 0;
    const remaining = expiresAt - Date.now();
    if (!stored || remaining <= 0) {
      basicInfoDraftStorage.clear(userId);
      return undefined;
    }
    basicInfoDraftStorage.write(userId, { expiresAt, form, verification: stored });
    const timer = window.setTimeout(() => basicInfoDraftStorage.clear(userId), remaining);
    return () => window.clearTimeout(timer);
  }, [userId, form, verification]);

  return useCallback(() => {
    if (userId) basicInfoDraftStorage.clear(userId);
  }, [userId]);
}
