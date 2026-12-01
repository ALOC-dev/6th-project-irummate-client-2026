import type { components } from '@shared/api/generated/schema';

// 서버 동의 기록(GET /api/privacy/consents/me) → 필수 동의를 모두 했는지.
// 서버가 기본 정보 저장 전에 확인하는 조건(PrivacyConsentService.requireRequiredConsents)과 같게 본다:
// 필수 항목(required: true)마다 상태가 AGREED이고, 동의한 문서 버전이 서버의 현재 버전과 같아야 한다.
// 필수 항목을 이름으로 고르지 않고 서버가 준 required로 고른다. 필수 항목이 새로 생겨도 이 코드는 그대로다(ADR 0009 결정 5).
// 단계 판정에 쓰는 입력이라 이 feature(auth)에 둔다. 동의 제출은 terms feature가 한다.
type ConsentsResponse = components['schemas']['ConsentsResponse'];
type ConsentView = NonNullable<ConsentsResponse['consents']>[number];

const AGREED = 'AGREED';

function isCurrentAgreement(consent: ConsentView): boolean {
  return (
    consent.status === AGREED &&
    typeof consent.documentVersion === 'string' &&
    consent.documentVersion === consent.currentDocumentVersion
  );
}

// 응답 모양이 어긋나거나 필수 항목이 하나도 없으면 미동의로 본다. 약관 화면이 다시 나올 뿐이고,
// 다시 제출하면 서버가 같은 내용은 204로 받고, 빠진 필수 동의는 재동의로 채운다.
export function readRequiredConsentsAgreed(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const { consents } = raw as ConsentsResponse;
  if (!Array.isArray(consents)) return false;

  const required = consents.filter((consent) => consent?.required === true);
  return required.length > 0 && required.every(isCurrentAgreement);
}
