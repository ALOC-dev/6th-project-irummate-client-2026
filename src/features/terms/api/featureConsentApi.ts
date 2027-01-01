// 기능별 동의 API. 경로와 본문은 서버 PrivacyConsentController·ConsentRequests.ChangeRequest에 맞춘다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';

import { CONTACT_CONSENT, FEATURE_CONSENTS, type FeatureConsentType } from '../config/featureConsents';
import type { OptionalConsentAction } from '../model/aiConsent';
import { readContactContexts, type ContactContext } from '../model/contactConsent';
import { readFeatureConsents, type FeatureConsentState, type FeatureConsentStates } from '../model/featureConsent';

// GET /api/privacy/consents/me (operationId: findMine)
export async function findMyFeatureConsents(): Promise<FeatureConsentStates> {
  const response = await apiClient.get<ApiEnvelope<unknown>>('/api/privacy/consents/me');
  return readFeatureConsents(unwrap(response.data));
}

// PUT /api/privacy/consents/{type} (operationId: change). 성공은 204.
// 조회한 뒤 학기나 결정이 바뀌었으면 409 CONSENT_STATE_CHANGED, 동의서 버전이 다르면 409 CONSENT_VERSION_CONFLICT.
export async function changeFeatureConsent(
  type: FeatureConsentType,
  action: OptionalConsentAction,
  state: FeatureConsentState,
): Promise<void> {
  await apiClient.put(`/api/privacy/consents/${type}`, {
    action,
    documentVersion: FEATURE_CONSENTS[type].documentVersion,
    scopeRef: state.scopeRef,
    expectedDecisionId: state.decisionId,
  });
}

// GET /api/privacy/consents/me?include=contact → 이번 학기 최종 확정 건별 연락처 제공 동의
export async function findMyContactContexts(): Promise<ContactContext[]> {
  const response = await apiClient.get<ApiEnvelope<unknown>>('/api/privacy/consents/me', { params: { include: 'contact' } });
  return readContactContexts(unwrap(response.data));
}

// PUT /api/privacy/consents/CONTACT_PROVISION. 지금 교환할 수 없는 확정 건이면 서버가 거절한다(CONTACT_UNAVAILABLE).
export async function changeContactConsent(action: OptionalConsentAction, context: ContactContext): Promise<void> {
  await apiClient.put('/api/privacy/consents/CONTACT_PROVISION', {
    action,
    documentVersion: CONTACT_CONSENT.documentVersion,
    pairRef: context.pairRef,
    revision: context.revision,
    expectedDecisionId: context.decisionId,
  });
}
