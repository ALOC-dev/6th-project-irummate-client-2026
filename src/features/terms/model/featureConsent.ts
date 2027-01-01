import type { FeatureConsentType } from '../config/featureConsents';
import { findConsentView, isCurrentAgreement } from './consentView';

// 기능별 동의 하나의 상태. scopeRef·decisionId는 바꿀 때 서버에 그대로 돌려보낸다(그 사이 바뀌었으면 409).
export interface FeatureConsentState {
  // 현재 버전에 동의함(기능을 쓸 수 있음)
  agreed: boolean;
  // 예전 버전이라도 동의해 둔 상태(철회할 수 있음)
  withdrawable: boolean;
  scopeRef: string | null;
  decisionId: number | null;
}

export type FeatureConsentStates = Record<FeatureConsentType, FeatureConsentState>;

export function readFeatureConsent(raw: unknown, type: FeatureConsentType): FeatureConsentState {
  const view = findConsentView(raw, type);
  return {
    agreed: isCurrentAgreement(view),
    withdrawable: view?.status === 'AGREED',
    scopeRef: typeof view?.scopeRef === 'string' ? view.scopeRef : null,
    decisionId: typeof view?.decisionId === 'number' ? view.decisionId : null,
  };
}

export function readFeatureConsents(raw: unknown): FeatureConsentStates {
  return {
    CERTIFICATION_COLLECTION: readFeatureConsent(raw, 'CERTIFICATION_COLLECTION'),
    SURVEY_COLLECTION: readFeatureConsent(raw, 'SURVEY_COLLECTION'),
    SURVEY_INTRO_COLLECTION: readFeatureConsent(raw, 'SURVEY_INTRO_COLLECTION'),
    MATCH_PROFILE_PROVISION: readFeatureConsent(raw, 'MATCH_PROFILE_PROVISION'),
  };
}
