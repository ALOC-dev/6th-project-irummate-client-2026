// 서비스 이용 기록 분석 동의(서버 USAGE_ANALYTICS, 선택). 기본값은 꺼짐이고 MY에서 언제든 끌 수 있다(ADR 0022).
import { findConsentView, isCurrentAgreement } from './consentView';

export const USAGE_ANALYTICS_CONSENT_TYPE = 'USAGE_ANALYTICS';

export function readUsageAnalyticsAgreed(raw: unknown): boolean {
  return isCurrentAgreement(findConsentView(raw, USAGE_ANALYTICS_CONSENT_TYPE));
}
