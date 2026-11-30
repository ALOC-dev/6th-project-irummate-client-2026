import { http, HttpResponse, type HttpHandler } from 'msw';

import { mswAccessToken } from '../fixtures/session';
import { getSessionScenario, setSessionScenario } from '../scenarios/session';
import { fail, ok } from './envelope';

// terms 핸들러 (iaruok 담당). 이 feature 담당자만 이 파일을 고친다.
// 서버 동의 API(/api/privacy/consents) 흉내. 응답 모양은 서버 PrivacyConsentController와 같다.

// 서버의 현재 동의서 버전(PrivacyConsentService). 클라이언트 약관 설정의 버전과 같아야 한다.
export const mswConsentDocumentVersion = '1.0';

type ConsentStatus = 'NOT_DECIDED' | 'AGREED' | 'DECLINED' | 'WITHDRAWN';

type ConsentType = 'TERMS_OF_SERVICE' | 'PROFILE_COLLECTION' | 'AI_CERT_TRAINING';

function consentView(type: ConsentType, status: ConsentStatus) {
  const decided = status !== 'NOT_DECIDED';
  return {
    type,
    required: type !== 'AI_CERT_TRAINING',
    status,
    documentVersion: decided ? mswConsentDocumentVersion : null,
    currentDocumentVersion: mswConsentDocumentVersion,
    updatedAt: decided ? '2026-11-28T00:00:00Z' : null,
  };
}

// 약관 단계만 아직 고르지 않은 상태이고, 그 뒤 단계는 필수 동의·AI 거부로 낸 상태다.
function profileConsentStatus(): ConsentStatus {
  const scenario = getSessionScenario();
  return scenario.session === 'onboarding' && scenario.stage === 'terms' ? 'NOT_DECIDED' : 'AGREED';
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
    const ai: ConsentStatus = profile === 'AGREED' ? 'DECLINED' : 'NOT_DECIDED';
    // 서버는 동의 종류 3개(TERMS_OF_SERVICE·PROFILE_COLLECTION·AI_CERT_TRAINING)를 모두 돌려준다.
    return ok({
      consents: [
        consentView('TERMS_OF_SERVICE', profile),
        consentView('PROFILE_COLLECTION', profile),
        consentView('AI_CERT_TRAINING', ai),
      ],
    });
  }),

  // 서버 규칙: 세 항목 모두 필수 필드(빠지면 400), 개인정보 수집·이용약관 미동의 403, 버전 불일치 409, 성공 204. 약관 단계였으면 소개 단계로 넘긴다(가짜 서버에 기록된 것처럼).
  http.post('*/api/privacy/consents/onboarding', async ({ request }) => {
    if (request.headers.get('Authorization') !== `Bearer ${mswAccessToken}`) {
      return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    }
    const body = (await request.json()) as OnboardingBody;
    if (!body.termsOfService || !body.profileCollection || !body.aiCertTraining) {
      return fail(400, 'INVALID_INPUT', '입력값이 유효하지 않습니다.');
    }
    if (body.profileCollection.agreed !== true) {
      return fail(403, 'PROFILE_CONSENT_REQUIRED', '회원 상세정보 수집·이용 동의가 필요합니다.');
    }
    if (body.termsOfService.agreed !== true) {
      return fail(403, 'TERMS_CONSENT_REQUIRED', '서비스 이용약관 동의가 필요합니다.');
    }
    const versions = [
      body.termsOfService.documentVersion,
      body.profileCollection.documentVersion,
      body.aiCertTraining.documentVersion,
    ];
    if (versions.some((version) => version !== mswConsentDocumentVersion)) {
      return fail(409, 'CONSENT_VERSION_CONFLICT', '현재 동의서를 다시 확인해 주세요.');
    }
    const scenario = getSessionScenario();
    if (scenario.session === 'onboarding' && scenario.stage === 'terms') {
      setSessionScenario({ session: 'onboarding', stage: 'intro' });
    }
    return new HttpResponse(null, { status: 204 });
  }),
];
