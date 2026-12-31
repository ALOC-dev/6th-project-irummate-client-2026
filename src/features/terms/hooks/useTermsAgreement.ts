import { useCallback, useState } from 'react';

import { AppError, isAppError } from '@shared/api';

import {
  agreeRequiredConsent,
  changeUsageAnalyticsConsent,
  CONSENT_ERROR_CODES,
  submitOnboardingConsents,
} from '../api/termsApi';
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
import { toOnboardingConsentRequest, toRequiredReagreements, toUsageAnalyticsAgreement } from '../model/consentRequest';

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

// 가입 동의를 낸다. 이미 낸 사용자(409 ALREADY_SUBMITTED)가 약관 화면에 다시 왔다면
// 필수 동의가 빠졌거나(서버가 이용약관을 기록하기 전 가입) 예전 버전이라는 뜻이라, 필수 동의만 다시 받는다(ADR 0009 결정 7).
// 선택 동의(AI 학습, 이용 기록 분석)는 처음 낸 값을 그대로 두고, MY 개인정보 설정에서 바꾼다.
async function submitConsents(state: AgreementState): Promise<void> {
  try {
    await submitOnboardingConsents(toOnboardingConsentRequest(state));
  } catch (caught) {
    const alreadySubmitted = isAppError(caught) && caught.code === CONSENT_ERROR_CODES.alreadySubmitted;
    if (!alreadySubmitted) throw caught;
    for (const reagreement of toRequiredReagreements()) {
      await agreeRequiredConsent(reagreement);
    }
    return;
  }
  await agreeUsageAnalytics(state);
}

// 가입 동의가 접수된 뒤 이용 기록 분석에 체크했을 때만 보낸다. 실패해도 가입은 계속하고, MY에서 다시 켤 수 있다.
async function agreeUsageAnalytics(state: AgreementState): Promise<void> {
  const agreement = toUsageAnalyticsAgreement(state);
  if (!agreement) return;
  try {
    await changeUsageAnalyticsConsent('AGREE', agreement.documentVersion);
  } catch {
    // 가입을 막지 않는다.
  }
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
      await submitConsents(state);
    } catch (caught) {
      setError(isAppError(caught) ? caught : new AppError({ kind: 'server' }));
      setIsSubmitting(false);
      return;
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
