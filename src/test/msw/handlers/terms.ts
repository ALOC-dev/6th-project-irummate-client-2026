import { http, HttpResponse, type HttpHandler } from 'msw';

import { mswAccessToken } from '../fixtures/session';
import { getSessionScenario, setSessionScenario } from '../scenarios/session';
import { getMswFaqConsent, getMswFaqDecisionId } from './chat';
import { fail, ok } from './envelope';
import { getMswFeatureConsent, mswSemester, setMswFeatureConsent, type MswFeatureConsent } from './featureConsents';
import { mswContactContexts } from './roommate';
import { setMswHasSurvey } from './roommateSurvey';

// terms 핸들러.
// 서버 동의 API(/api/privacy/consents) 흉내. 응답 모양은 서버 PrivacyConsentController와 같다.

// 서버의 현재 동의서 버전(PrivacyConsentService). 클라이언트 약관 설정의 버전과 같아야 한다.
// 동의안 v2.0: 이용약관·개인정보 수집은 2.0, 비활성 선택 항목은 1.0 그대로다.
export const mswConsentDocumentVersion = '1.0';
export const mswRequiredConsentDocumentVersion = '2.0';

type ConsentStatus = 'NOT_DECIDED' | 'AGREED' | 'DECLINED' | 'WITHDRAWN';

type ConsentType = 'TERMS_OF_SERVICE' | 'PROFILE_COLLECTION' | 'AI_CERT_TRAINING' | 'USAGE_ANALYTICS';

// 이룸봇 FAQ 동의. 서버 현재 안내문 버전은 1.0이다.
function faqConsentView(agreed: boolean) {
  return {
    type: 'FAQ_OPENAI_TRANSFER',
    required: false,
    status: agreed ? 'AGREED' : 'NOT_DECIDED',
    documentVersion: agreed ? '1.0' : null,
    currentDocumentVersion: '1.0',
    updatedAt: agreed ? '2026-11-28T00:00:00Z' : null,
    scopeRef: 'GLOBAL',
    decisionId: getMswFaqDecisionId(),
  };
}

function consentView(type: ConsentType, status: ConsentStatus) {
  const decided = status !== 'NOT_DECIDED';
  const required = type === 'TERMS_OF_SERVICE' || type === 'PROFILE_COLLECTION';
  const version = required ? mswRequiredConsentDocumentVersion : mswConsentDocumentVersion;
  return {
    type,
    required,
    status,
    documentVersion: decided ? version : null,
    currentDocumentVersion: version,
    updatedAt: decided ? '2026-11-28T00:00:00Z' : null,
  };
}

const SEMESTER_CONSENTS = ['CERTIFICATION_COLLECTION', 'SURVEY_COLLECTION', 'SURVEY_INTRO_COLLECTION', 'MATCH_PROFILE_PROVISION'] as const;

function featureConsentView(type: MswFeatureConsent) {
  const { status, decisionId } = getMswFeatureConsent(type);
  const decided = status !== 'NOT_DECIDED';
  return {
    type,
    required: false,
    status,
    documentVersion: decided ? '1.0' : null,
    currentDocumentVersion: '1.0',
    updatedAt: decided ? '2026-11-28T00:00:00Z' : null,
    scopeRef: mswSemester,
    decisionId,
  };
}

interface FeatureChangeBody {
  action?: unknown;
  documentVersion?: unknown;
  scopeRef?: unknown;
  expectedDecisionId?: unknown;
  pairRef?: unknown;
  revision?: unknown;
}

// 기능별 동의 바꾸기. 서버 규칙: 학기(scopeRef)·확정 건(pairRef, revision)·마지막 결정 번호가 다르면 409 CONSENT_STATE_CHANGED,
// 동의서 버전이 다르면 409 CONSENT_VERSION_CONFLICT, 성공 204.
function featureConsentHandler(type: MswFeatureConsent) {
  return http.put(`*/api/privacy/consents/${type}`, async ({ request }) => {
    if (request.headers.get('Authorization') !== `Bearer ${mswAccessToken}`) {
      return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    }
    const body = (await request.json()) as FeatureChangeBody;
    const changed = () => fail(409, 'CONSENT_STATE_CHANGED', '동의 상태가 변경됐습니다. 다시 확인해 주세요.');
    if (type === 'CONTACT_PROVISION') {
      if (!mswContactContexts().some((item) => item.pairRef === body.pairRef && item.revision === body.revision)) return changed();
    } else if (body.scopeRef !== mswSemester) {
      return changed();
    }
    if (body.expectedDecisionId !== getMswFeatureConsent(type).decisionId) return changed();
    if (body.action === 'AGREE') {
      if (body.documentVersion !== '1.0') return fail(409, 'CONSENT_VERSION_CONFLICT', '현재 동의서를 다시 확인해 주세요.');
      setMswFeatureConsent(type, 'AGREED');
    } else if (body.action === 'WITHDRAW') {
      // 철회의 결과도 흉내 낸다: 인증 동의는 인증이 끝나고, 설문 동의는 설문이 지워진다.
      setMswFeatureConsent(type, 'WITHDRAWN');
      if (type === 'CERTIFICATION_COLLECTION') setSessionScenario({ session: 'uncertified' });
      if (type === 'SURVEY_COLLECTION') setMswHasSurvey(false);
    } else {
      return fail(400, 'INVALID_INPUT', '입력값이 유효하지 않습니다.');
    }
    return new HttpResponse(null, { status: 204 });
  });
}

// 약관 단계만 아직 고르지 않은 상태이고, 그 뒤 단계는 필수 동의·AI 거부로 낸 상태다.
function profileConsentStatus(): ConsentStatus {
  const scenario = getSessionScenario();
  return scenario.session === 'onboarding' && scenario.stage === 'terms' ? 'NOT_DECIDED' : 'AGREED';
}

// 서버가 이용약관 동의를 기록하기 전(2026-11-28 이전)에 가입 동의를 낸 계정 흉내.
// 개인정보 수집 동의는 있고 이용약관 기록은 없다. 이용약관 재동의(PUT)를 받으면 풀린다.
let termsRecordMissing = false;

export function setMswTermsRecordMissing(missing: boolean): void {
  termsRecordMissing = missing;
}

export function resetMswRequiredConsents(): void {
  termsRecordMissing = false;
}

function termsConsentStatus(): ConsentStatus {
  return termsRecordMissing ? 'NOT_DECIDED' : profileConsentStatus();
}

// MY 개인정보 동의 관리에서 바꾼 AI 학습 활용 동의(가짜 서버 기록). null이면 가입 때 값(거부)을 쓴다.
let aiConsentOverride: ConsentStatus | null = null;

export function resetMswAiConsent(): void {
  aiConsentOverride = null;
}

// 동의안 v2.0 이전에 동의해 둔 계정처럼 만든다(MY에서 철회만 할 수 있는 상태 시험용).
export function setMswAiConsent(status: ConsentStatus): void {
  aiConsentOverride = status;
}

// 서비스 이용 기록 분석 동의(가짜 서버 기록). 가입 동의 제출에 들어가지 않아 처음에는 늘 고르지 않음이다.
let usageAnalyticsStatus: ConsentStatus = 'NOT_DECIDED';

export function setMswUsageAnalyticsConsent(status: ConsentStatus): void {
  usageAnalyticsStatus = status;
}

export function getMswUsageAnalyticsConsent(): ConsentStatus {
  return usageAnalyticsStatus;
}

export function resetMswUsageAnalyticsConsent(): void {
  usageAnalyticsStatus = 'NOT_DECIDED';
}

interface ChangeBody {
  action?: unknown;
  documentVersion?: unknown;
}

// 필수 동의 재동의(PUT /api/privacy/consents/{TERMS_OF_SERVICE|PROFILE_COLLECTION}).
// 서버 규칙: AGREE만(WITHDRAW 403, 그 밖 400), 버전 불일치 409, 가입 동의 기록이 없으면 403, 성공 204.
function requiredConsentHandler(type: 'TERMS_OF_SERVICE' | 'PROFILE_COLLECTION') {
  return http.put(`*/api/privacy/consents/${type}`, async ({ request }) => {
    if (request.headers.get('Authorization') !== `Bearer ${mswAccessToken}`) {
      return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    }
    const body = (await request.json()) as ChangeBody;
    if (body.action === 'WITHDRAW') {
      return fail(403, 'CONSENT_NOT_WITHDRAWABLE', '필수 동의 철회는 앱 설정의 운영팀 문의로 요청해 주세요.');
    }
    if (body.action !== 'AGREE') return fail(400, 'INVALID_INPUT', '입력값이 유효하지 않습니다.');
    if (body.documentVersion !== mswRequiredConsentDocumentVersion) {
      return fail(409, 'CONSENT_VERSION_CONFLICT', '현재 동의서를 다시 확인해 주세요.');
    }
    if (profileConsentStatus() === 'NOT_DECIDED') {
      return fail(403, 'PROFILE_CONSENT_REQUIRED', '회원 상세정보 수집·이용 동의가 필요합니다.');
    }
    if (type === 'TERMS_OF_SERVICE') termsRecordMissing = false;
    return new HttpResponse(null, { status: 204 });
  });
}

interface AgreementBody {
  agreed?: unknown;
  documentVersion?: unknown;
}

interface OnboardingBody {
  termsOfService?: AgreementBody;
  profileCollection?: AgreementBody;
  aiCertTraining?: AgreementBody;
}

export const termsHandlers: HttpHandler[] = [
  http.get('*/api/privacy/consents/me', ({ request }) => {
    if (request.headers.get('Authorization') !== `Bearer ${mswAccessToken}`) {
      return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    }
    const profile = profileConsentStatus();
    const ai: ConsentStatus = profile === 'AGREED' ? (aiConsentOverride ?? 'DECLINED') : 'NOT_DECIDED';
    // 서버는 동의 종류를 모두 돌려준다. 여기서는 앱이 쓰는 종류만 흉내 낸다(FAQ 동의 상태는 chat 핸들러가 가진다).
    return ok({
      consents: [
        consentView('TERMS_OF_SERVICE', termsConsentStatus()),
        consentView('PROFILE_COLLECTION', profile),
        consentView('AI_CERT_TRAINING', ai),
        consentView('USAGE_ANALYTICS', usageAnalyticsStatus),
        faqConsentView(getMswFaqConsent()),
        ...SEMESTER_CONSENTS.map(featureConsentView),
      ],
      contactContexts: new URL(request.url).searchParams.get('include') === 'contact' ? mswContactContexts() : [],
    });
  }),

  // 서버 규칙(동의안 v2.0): AI 학습은 비활성 항목이라 철회만 받는다(그 밖은 400 INVALID_CONSENT_TYPE), 성공 204.
  http.put('*/api/privacy/consents/AI_CERT_TRAINING', async ({ request }) => {
    if (request.headers.get('Authorization') !== `Bearer ${mswAccessToken}`) {
      return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    }
    const body = (await request.json()) as ChangeBody;
    // 동의안 v2.0: 비활성 항목이라 철회만 받는다(서버 INVALID_CONSENT_TYPE).
    if (body.action !== 'WITHDRAW') return fail(400, 'INVALID_CONSENT_TYPE', '지원하지 않는 동의 항목입니다.');
    if (aiConsentOverride === 'AGREED') aiConsentOverride = 'WITHDRAWN';
    return new HttpResponse(null, { status: 204 });
  }),

  // 서버 규칙(동의안 v2.0): 비활성 항목이라 철회만 받는다(그 밖은 400 INVALID_CONSENT_TYPE).
  // 동의하지 않은 상태의 철회는 기록 없이 204, 성공 204.
  http.put('*/api/privacy/consents/USAGE_ANALYTICS', async ({ request }) => {
    if (request.headers.get('Authorization') !== `Bearer ${mswAccessToken}`) {
      return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    }
    const body = (await request.json()) as ChangeBody;
    if (body.action !== 'WITHDRAW') return fail(400, 'INVALID_CONSENT_TYPE', '지원하지 않는 동의 항목입니다.');
    if (usageAnalyticsStatus === 'AGREED') usageAnalyticsStatus = 'WITHDRAWN';
    return new HttpResponse(null, { status: 204 });
  }),

  // 서버 규칙(동의안 v2.0): 이용약관·개인정보 수집은 필수 필드(빠지면 400), AI 학습은 선택 필드. 미동의 403, 버전 불일치 409, 성공 204. 약관 단계였으면 소개 단계로 넘긴다(가짜 서버에 기록된 것처럼).
  http.post('*/api/privacy/consents/onboarding', async ({ request }) => {
    if (request.headers.get('Authorization') !== `Bearer ${mswAccessToken}`) {
      return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    }
    const body = (await request.json()) as OnboardingBody;
    if (!body.termsOfService || !body.profileCollection) {
      return fail(400, 'INVALID_INPUT', '입력값이 유효하지 않습니다.');
    }
    if (body.profileCollection.agreed !== true) {
      return fail(403, 'PROFILE_CONSENT_REQUIRED', '회원 상세정보 수집·이용 동의가 필요합니다.');
    }
    if (body.termsOfService.agreed !== true) {
      return fail(403, 'TERMS_CONSENT_REQUIRED', '서비스 이용약관 동의가 필요합니다.');
    }
    // 이미 가입 동의를 낸 계정은 처음 낸 내용과 같을 때만 204다. 이용약관 기록이 없는 계정은 처음 내용과 달라 409다.
    if (termsRecordMissing) {
      return fail(409, 'ONBOARDING_CONSENT_ALREADY_SUBMITTED', '가입 동의 제출이 이미 완료됐습니다.');
    }
    const versions = [body.termsOfService.documentVersion, body.profileCollection.documentVersion];
    if (versions.some((version) => version !== mswRequiredConsentDocumentVersion)) {
      return fail(409, 'CONSENT_VERSION_CONFLICT', '현재 동의서를 다시 확인해 주세요.');
    }
    const scenario = getSessionScenario();
    if (scenario.session === 'onboarding' && scenario.stage === 'terms') {
      setSessionScenario({ session: 'onboarding', stage: 'intro' });
    }
    return new HttpResponse(null, { status: 204 });
  }),

  requiredConsentHandler('TERMS_OF_SERVICE'),
  requiredConsentHandler('PROFILE_COLLECTION'),
  ...[...SEMESTER_CONSENTS, 'CONTACT_PROVISION' as const].map(featureConsentHandler),
];
