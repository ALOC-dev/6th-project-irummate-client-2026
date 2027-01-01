// 동의 화면 규칙. 모두 "이전 상태 → 다음 상태" 순수 함수다.
import { CONSENT_ITEMS, type ConsentItem, type ConsentKey } from '../config/terms';

export type AgreementState = Readonly<Record<ConsentKey, boolean>>;

export const EMPTY_AGREEMENT: AgreementState = {
  termsOfService: false,
  profileCollection: false,
  aiCertTraining: false,
  usageAnalytics: false,
  ageConfirmation: false,
};

export function isAllAgreed(state: AgreementState, items: readonly ConsentItem[] = CONSENT_ITEMS): boolean {
  return items.every((item) => state[item.key]);
}

export function isRequiredSatisfied(state: AgreementState, items: readonly ConsentItem[] = CONSENT_ITEMS): boolean {
  return items.filter((item) => item.required).every((item) => state[item.key]);
}

// 모두 켜져 있으면 모두 끄고, 하나라도 꺼져 있으면 모두 켠다.
export function toggleAll(state: AgreementState, items: readonly ConsentItem[] = CONSENT_ITEMS): AgreementState {
  const next = !isAllAgreed(state, items);
  return items.reduce<AgreementState>((acc, item) => ({ ...acc, [item.key]: next }), state);
}

export function toggleOne(state: AgreementState, key: ConsentKey): AgreementState {
  return { ...state, [key]: !state[key] };
}

// 약관 시트의 "동의"는 켜기만 한다. 이미 켜져 있으면 그대로 둔다.
export function agreeOne(state: AgreementState, key: ConsentKey): AgreementState {
  return state[key] ? state : { ...state, [key]: true };
}
