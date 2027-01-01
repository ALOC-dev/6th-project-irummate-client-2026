import { getSessionScenario } from '../scenarios/session';

// 기능별 동의(가짜 서버 기록). 응답과 핸들러는 terms.ts, 막는 쪽은 verification·roommate·roommateSurvey 핸들러다.
export type MswFeatureConsent =
  | 'CERTIFICATION_COLLECTION'
  | 'SURVEY_COLLECTION'
  | 'SURVEY_INTRO_COLLECTION'
  | 'MATCH_PROFILE_PROVISION'
  | 'CONTACT_PROVISION';
type Status = 'NOT_DECIDED' | 'AGREED' | 'WITHDRAWN';

export const mswSemester = '2026-2';

let records = new Map<MswFeatureConsent, { status: Status; decisionId: number }>();
let nextId = 1;
let partnerContactAgreed = true;

export function resetMswFeatureConsents(): void {
  records = new Map();
  nextId = 1;
  partnerContactAgreed = true;
}

// 정하지 않았으면: 인증까지 마친 사용자는 인증·설문·추천에 동의한 상태, 그 밖은 아직 고르지 않은 상태다. 연락처 제공은 늘 아직이다.
export function getMswFeatureConsent(type: MswFeatureConsent): { status: Status; decisionId: number | null } {
  const record = records.get(type);
  if (record) return record;
  const agreed = type !== 'CONTACT_PROVISION' && getSessionScenario().session === 'certified';
  return agreed ? { status: 'AGREED', decisionId: 1000 } : { status: 'NOT_DECIDED', decisionId: null };
}

export function setMswFeatureConsent(type: MswFeatureConsent, status: Status): void {
  records.set(type, { status, decisionId: nextId++ });
}

export function hasMswFeatureConsent(type: MswFeatureConsent): boolean {
  return getMswFeatureConsent(type).status === 'AGREED';
}

// 확정 상대가 연락처 제공에 동의했는지(기본 동의)
export function setMswPartnerContactAgreed(agreed: boolean): void {
  partnerContactAgreed = agreed;
}

export function isMswContactAvailable(): boolean {
  return partnerContactAgreed && hasMswFeatureConsent('CONTACT_PROVISION');
}
