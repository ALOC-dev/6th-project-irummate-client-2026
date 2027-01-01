import { useCallback, useRef, useState } from 'react';

import { AppError, isAppError } from '@shared/api';

import { agreeRequiredConsent, CONSENT_ERROR_CODES, submitOnboardingConsents } from '../api/termsApi';
import { NEW_MEMBER_SIGNUP_ITEMS, SIGNUP_CONSENT_ITEMS, type ConsentItem, type ConsentKey } from '../config/terms';
import {
  agreeOne,
  EMPTY_AGREEMENT,
  isAllAgreed,
  isRequiredSatisfied,
  toggleAll as toggleAllState,
  toggleOne,
  type AgreementState,
} from '../model/agreement';
import { toOnboardingConsentRequest, toRequiredReagreements, toSignupConsents, type SignupConsents } from '../model/consentRequest';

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
// 동의안 v2.0부터 가입 화면에서는 필수 항목만 받는다. 비활성이 된 선택 동의는 MY 개인정보 동의 관리에서 철회만 한다.
async function submitConsents(state: AgreementState): Promise<void> {
  try {
    await submitOnboardingConsents(toOnboardingConsentRequest(state));
  } catch (caught) {
    const alreadySubmitted = isAppError(caught) && caught.code === CONSENT_ERROR_CODES.alreadySubmitted;
    if (!alreadySubmitted) throw caught;
    for (const reagreement of toRequiredReagreements()) {
      await agreeRequiredConsent(reagreement);
    }
  }
}

// 동의 화면 상태(서버 데이터가 아님)와 제출. 기존 회원의 약관 (재)동의 화면이 쓴다.
export function useTermsAgreement({ onSubmitted }: UseTermsAgreementOptions): TermsAgreement {
  return useAgreementForm(SIGNUP_CONSENT_ITEMS, async (state) => {
    await submitConsents(state);
    await onSubmitted();
  });
}

export interface UseSignupAgreementOptions {
  // 가입 요청. 페이지가 auth의 useSignup으로 보내고 다음 화면으로 옮긴다. 실패하면 오류를 던진다(화면에 문구를 보임).
  submit(consents: SignupConsents): Promise<unknown>;
}

// 신규 회원 가입 화면(/signup): 만 14세 확인 + 필수 동의 2개(이슈 #160). 모두 체크해야 가입 버튼이 켜진다.
export function useSignupAgreement({ submit }: UseSignupAgreementOptions): TermsAgreement {
  return useAgreementForm(NEW_MEMBER_SIGNUP_ITEMS, async (state) => {
    const consents = toSignupConsents(state);
    if (consents) await submit(consents);
  });
}

function useAgreementForm(items: readonly ConsentItem[], send: (state: AgreementState) => Promise<void>): TermsAgreement {
  const [state, setState] = useState<AgreementState>(EMPTY_AGREEMENT);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  // 버튼을 빠르게 두 번 눌러도 한 번만 보낸다(상태 갱신 전에 들어온 두 번째 누름을 막음).
  const runningRef = useRef(false);

  const toggleAll = useCallback(() => setState((prev) => toggleAllState(prev, items)), [items]);
  const toggle = useCallback((key: ConsentKey) => setState((prev) => toggleOne(prev, key)), []);
  const agreeFromSheet = useCallback((key: ConsentKey) => setState((prev) => agreeOne(prev, key)), []);

  const submit = useCallback(async () => {
    if (!isRequiredSatisfied(state, items) || runningRef.current) return;
    runningRef.current = true;
    setIsSubmitting(true);
    setError(null);
    try {
      await send(state);
    } catch (caught) {
      setError(isAppError(caught) ? caught : new AppError({ kind: 'server' }));
    } finally {
      runningRef.current = false;
      setIsSubmitting(false);
    }
  }, [state, items, send]);

  return {
    items,
    state,
    allAgreed: isAllAgreed(state, items),
    canSubmit: isRequiredSatisfied(state, items) && !isSubmitting,
    isSubmitting,
    error,
    toggleAll,
    toggle,
    agreeFromSheet,
    submit,
  };
}
