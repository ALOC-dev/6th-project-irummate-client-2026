import { useCallback, useState } from 'react';

import { AppError, isAppError } from '@shared/api';

import { submitOnboardingConsents, CONSENT_ERROR_CODES } from '../api/termsApi';
import { CONSENT_ITEMS, type ConsentItem, type ConsentKey } from '../config/terms';
import {
  agreeOne,
  EMPTY_AGREEMENT,
  isAllAgreed,
  isRequiredSatisfied,
  toggleAll as toggleAllState,
  toggleOne,
  type AgreementState,
} from '../model/agreement';
import { toOnboardingConsentRequest } from '../model/consentRequest';

export interface TermsAgreement {
  items: readonly ConsentItem[];
  state: AgreementState;
  allAgreed: boolean;
  // 필수를 모두 동의했고 제출 중이 아닐 때 true. "동의하고 계속하기" 버튼을 켠다.
  canSubmit: boolean;
  isSubmitting: boolean;
  error: AppError | null;
  toggleAll(): void;
  toggle(key: ConsentKey): void;
  agreeFromSheet(key: ConsentKey): void;
  submit(): Promise<void>;
}

export interface UseTermsAgreementOptions {
  // 제출이 끝난 뒤 부른다. 페이지가 세션 재확인(auth의 useRevalidateSession)을 넘긴다.
  // 다음 화면은 직접 정하지 않고, 다시 판정한 가입 단계가 정한다. feature끼리 import하지 않으므로 페이지가 잇는다.
  onSubmitted(): Promise<unknown> | void;
}

// 동의 화면 상태(서버 데이터가 아님)와 제출.
export function useTermsAgreement({ onSubmitted }: UseTermsAgreementOptions): TermsAgreement {
  const [state, setState] = useState<AgreementState>(EMPTY_AGREEMENT);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<AppError | null>(null);

  const toggleAll = useCallback(() => setState((prev) => toggleAllState(prev)), []);
  const toggle = useCallback((key: ConsentKey) => setState((prev) => toggleOne(prev, key)), []);
  const agreeFromSheet = useCallback((key: ConsentKey) => setState((prev) => agreeOne(prev, key)), []);

  const submit = useCallback(async () => {
    if (!isRequiredSatisfied(state) || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await submitOnboardingConsents(toOnboardingConsentRequest(state));
    } catch (caught) {
      // 이미 동의를 낸 사용자(다른 기기 등)는 오류로 보이지 않고 단계를 다시 판정한다.
      // 선택 동의(AI 학습)는 나중에 MY에서 바꿀 수 있다.
      const alreadySubmitted = isAppError(caught) && caught.code === CONSENT_ERROR_CODES.alreadySubmitted;
      if (!alreadySubmitted) {
        setError(isAppError(caught) ? caught : new AppError({ kind: 'server' }));
        setIsSubmitting(false);
        return;
      }
    }
    try {
      await onSubmitted();
    } finally {
      setIsSubmitting(false);
    }
  }, [state, isSubmitting, onSubmitted]);

  return {
    items: CONSENT_ITEMS,
    state,
    allAgreed: isAllAgreed(state),
    canSubmit: isRequiredSatisfied(state) && !isSubmitting,
    isSubmitting,
    error,
    toggleAll,
    toggle,
    agreeFromSheet,
    submit,
  };
}
