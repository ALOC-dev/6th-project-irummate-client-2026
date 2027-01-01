import { http, HttpResponse, type HttpHandler } from 'msw';

import { mswAccessToken } from '../fixtures/session';
import { getSessionScenario, setSessionScenario } from '../scenarios/session';
import { fail, ok } from './envelope';
import { hasMswFeatureConsent } from './featureConsents';

// verification 핸들러.
// 서버 CertificationController(/api/certifications/...) 흉내. 업로드 주소는 가짜 저장소 주소다.

export const MSW_UPLOAD_URL = 'https://msw-storage.test/certifications/upload';
export const MSW_IMAGE_KEY = 'certifications/2026-2/1/proof.png';
// 서버 S3Utils.MAX_IMAGE_SIZE_BYTES와 같은 값(5MB)
const MSW_MAX_FILE_SIZE = 5 * 1024 * 1024;

function authorized(request: Request): boolean {
  return request.headers.get('Authorization') === `Bearer ${mswAccessToken}`;
}

function currentStatus(): 'NONE' | 'PENDING' | 'APPROVED' {
  const scenario = getSessionScenario();
  if (scenario.session === 'pending') return 'PENDING';
  if (scenario.session === 'onboarding' && scenario.stage === 'nickname') return 'PENDING';
  if (scenario.session === 'certified') return 'APPROVED';
  return 'NONE';
}

export const verificationHandlers: HttpHandler[] = [
  http.get('*/api/certifications/me', ({ request }) => {
    if (!authorized(request)) return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    return ok({ status: currentStatus(), adminComment: null });
  }),

  http.post('*/api/certifications/presigned-url', async ({ request }) => {
    if (!authorized(request)) return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    // 서버는 fileSize(1~5MB)가 없거나 범위를 벗어나면 400으로 거절한다.
    const body = (await request.json().catch(() => null)) as { fileSize?: unknown } | null;
    const fileSize = body?.fileSize;
    if (typeof fileSize !== 'number' || fileSize < 1 || fileSize > MSW_MAX_FILE_SIZE) {
      return fail(400, 'INVALID_INPUT', '입력값이 유효하지 않습니다.');
    }
    if (!hasMswFeatureConsent('CERTIFICATION_COLLECTION')) return fail(403, 'CONSENT_REQUIRED', '이 기능의 개인정보 동의가 필요합니다.');
    if (currentStatus() !== 'NONE') return fail(409, 'CERTIFICATION_ALREADY_EXISTS', '이미 인증 요청이 존재합니다.');
    return ok({
      uploadUrl: MSW_UPLOAD_URL,
      imageKey: MSW_IMAGE_KEY,
      semester: '2026-2',
      expiresAt: '2026-11-30T12:05:00',
    });
  }),

  // 가짜 저장소: 올린 파일을 받기만 한다.
  http.put(MSW_UPLOAD_URL, () => new HttpResponse(null, { status: 200 })),

  // 요청하면 심사 중으로 기록한다(가짜 서버에 기록된 것처럼). 가입 중이면 다음은 닉네임 단계다.
  http.post('*/api/certifications', ({ request }) => {
    if (!authorized(request)) return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    if (currentStatus() !== 'NONE') return fail(409, 'CERTIFICATION_ALREADY_EXISTS', '이미 인증 요청이 존재합니다.');
    const scenario = getSessionScenario();
    setSessionScenario(scenario.session === 'onboarding' ? { session: 'onboarding', stage: 'nickname' } : { session: 'pending' });
    return ok({ certificationStatus: 'PENDING', imageKey: MSW_IMAGE_KEY, adminComment: null }, 201);
  }),
];
