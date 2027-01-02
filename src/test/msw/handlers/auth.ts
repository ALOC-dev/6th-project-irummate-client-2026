import { http, HttpResponse } from 'msw';

import { mswAccessToken, serverUserBase } from '../fixtures/session';
import { getSessionScenario, setSessionScenario, type SessionScenario } from '../scenarios/session';
import { fail, ok } from './envelope';
import { currentMswNickname } from './profile';

// 시나리오 → 서버 user 필드. 단계는 클라이언트의 판정 함수가 이 값으로 정한다.
// 약관 동의는 인증 상태 응답에 없고, 서버 동의 기록(handlers/terms.ts)이 시나리오에 맞게 준다(ADR 0009).
// 소개 완료·인증 건너뜀 표시는 서버가 모르는 기기 값이라 시나리오가 따로 채운다(scenarios/session.ts).
// 닉네임은 가입 중에는 null이고, 가입을 마친 사용자는 정한 닉네임을 준다(handlers/profile.ts).
function serverUser(scenario: Exclude<SessionScenario, { session: 'anonymous' }>) {
  const base = { ...serverUserBase, nickname: currentMswNickname() };
  if (scenario.session === 'certified') {
    const user = { ...base, detailsCompleted: true, certificationStatus: 'APPROVED' };
    // 만 14세 확인 기록이 없는 기존 회원은 서버가 가입 단계로 알려 준다.
    return scenario.ageConfirmed === false ? { ...user, onboardingStage: 'AGE_CONFIRMATION' } : user;
  }
  // 관리자는 가입 단계를 보지 않는다(단계 판정 2번). 서버의 관리자 계정처럼 역할만 ADMIN이다.
  if (scenario.session === 'admin') return { ...base, role: 'ADMIN', detailsCompleted: true };
  if (scenario.session === 'pending') return { ...base, detailsCompleted: true, certificationStatus: 'PENDING' };
  // 건너뛴 사용자는 서버에서 인증 요청이 없는 사용자와 같다.
  if (scenario.session === 'uncertified') return { ...base, detailsCompleted: true };
  switch (scenario.stage) {
    case 'terms':
    case 'intro':
    case 'profile':
      return base;
    case 'certification':
      return { ...base, detailsCompleted: true };
    // 인증을 요청하고 닉네임을 아직 정하지 않음
    case 'nickname':
      return { ...base, detailsCompleted: true, certificationStatus: 'PENDING' };
  }
}

// 가입 요청의 만 14세 확인·필수 동의 검사. 확인 없음 → 403, 문서 버전이 다름 → 409(동의안 v2.0 서버 규칙과 같음).
function signupConsentError(body: SignupBody | null) {
  if (body?.ageConfirmed !== true) return fail(403, 'AGE_CONFIRMATION_REQUIRED', '만 14세 이상 확인이 필요합니다.');
  if (body.termsOfService?.agreed !== true) return fail(403, 'TERMS_CONSENT_REQUIRED', '서비스 이용약관 동의가 필요합니다.');
  if (body.profileCollection?.agreed !== true) return fail(403, 'PROFILE_CONSENT_REQUIRED', '개인정보 수집·이용 동의가 필요합니다.');
  const versions = [body.ageDocumentVersion === '1.0', body.termsOfService.documentVersion === '2.0', body.profileCollection.documentVersion === '2.0'];
  if (versions.includes(false)) return fail(409, 'CONSENT_VERSION_CONFLICT', '동의 문서 버전이 최신이 아닙니다.');
  return null;
}

interface SignupBody {
  signupToken?: unknown;
  ageConfirmed?: unknown;
  ageDocumentVersion?: unknown;
  termsOfService?: { agreed?: unknown; documentVersion?: unknown };
  profileCollection?: { agreed?: unknown; documentVersion?: unknown };
}

export const MSW_SIGNUP_TOKEN = 'msw-signup-token';
let issuedSignupToken: string | null = null;

// 소셜 로그인 응답. 신규 회원(signup 시나리오)은 임시 가입 토큰을, 기존 회원은 접근 토큰을 준다(이슈 #160).
// 기존 회원이 비로그인 상태에서 로그인하면 인증 완료 시나리오로 바꾼다(가짜 서버에 사용자가 있는 것처럼).
function socialLoginResponse() {
  const scenario = getSessionScenario();
  if (scenario.session === 'anonymous' && scenario.newMember) {
    issuedSignupToken = MSW_SIGNUP_TOKEN;
    return ok({ status: 'SIGNUP_REQUIRED', signupToken: MSW_SIGNUP_TOKEN, expiresIn: 600 });
  }
  if (scenario.session === 'anonymous') setSessionScenario({ session: 'certified' });
  return ok({ status: 'LOGIN_SUCCESS', accessToken: mswAccessToken });
}

const MSW_APPLE_NONCE_PREFIX = 'msw-apple-nonce-';
let appleNonceCount = 0;
let issuedAppleNonce: string | null = null;

interface AuthHandlerOptions {
  // 테스트에서 재발급을 일부러 실패시킬 때 'fail'
  refresh?: 'ok' | 'fail';
}

// 인증 API 흉내: 재발급·상태 조회·카카오 코드 교환·Apple 로그인·가입·만 14세 확인·로그아웃·탈퇴 (2학기 서버 경로·응답 모양)
// 가입(POST /api/auth/signup·/cancel)과 만 14세 확인(PUT /api/users/me/age-confirmation)은 서버 #77(feature/integration)의 응답에 맞춘다.
export function createAuthHandlers({ refresh = 'ok' }: AuthHandlerOptions = {}) {
  return [
    http.post('*/api/auth/refresh', () => {
      // 비로그인은 재발급 쿠키가 없는 상태라 401이다.
      if (refresh === 'fail' || getSessionScenario().session === 'anonymous') {
        return fail(401, 'UNAUTHORIZED', '다시 로그인해 주세요.');
      }
      return ok({ accessToken: mswAccessToken, tokenType: 'Bearer' });
    }),
    http.get('*/api/auth/status', ({ request }) => {
      // 서버와 같이 토큰이 없거나 틀려도(만료·폐기) 401이 아니라 200 + authenticated: false다. 이 경로는 공개라서다.
      if (request.headers.get('Authorization') !== `Bearer ${mswAccessToken}`) {
        return ok({ authenticated: false, user: null });
      }
      const scenario = getSessionScenario();
      if (scenario.session === 'anonymous') return ok({ authenticated: false, user: null });
      return ok({ authenticated: true, user: serverUser(scenario) });
    }),
    // 로그아웃·탈퇴하면 비로그인으로 돌린다. 개발 서버에서 로그인 → 로그아웃을 이어서 시험할 수 있다.
    http.get('*/api/auth/kakao/callback', () => socialLoginResponse()),
    // Apple 로그인: nonce를 주고, 로그인 요청의 nonce가 마지막으로 준 값과 같을 때만 받아 준다(서버처럼 한 번만).
    http.get('*/api/auth/apple/nonce', () => {
      issuedAppleNonce = `${MSW_APPLE_NONCE_PREFIX}${++appleNonceCount}`;
      return ok(issuedAppleNonce);
    }),
    http.post('*/api/auth/apple/login', async ({ request }) => {
      const body = (await request.json()) as { nonce?: unknown } | null;
      if (!issuedAppleNonce || body?.nonce !== issuedAppleNonce) {
        return fail(401, 'UNAUTHORIZED', '유효하지 않거나 사용한 Apple nonce입니다.');
      }
      issuedAppleNonce = null;
      return socialLoginResponse();
    }),
    // 심사 계정 로그인: 서버처럼 심사 계정 아이디만 받는다. 비밀번호는 'wrong'만 틀린 값으로 본다.
    http.post('*/api/auth/review/login', async ({ request }) => {
      const body = (await request.json()) as { email?: string; password?: string } | null;
      if (!/^irummate\.review\.[abc](@irummate\.com)?$/.test(body?.email ?? '') || !body?.password || body.password === 'wrong') {
        return fail(401, 'UNAUTHORIZED', '인증이 필요합니다.');
      }
      setSessionScenario({ session: 'certified' });
      return ok({ status: 'LOGIN_SUCCESS', accessToken: mswAccessToken });
    }),
    // 가입: 마지막으로 준 임시 가입 토큰만 한 번 받아 준다. 가입하면 약관을 마친 가입 중 사용자(소개 단계)가 된다.
    http.post('*/api/auth/signup', async ({ request }) => {
      const body = (await request.json()) as SignupBody | null;
      if (!issuedSignupToken || body?.signupToken !== issuedSignupToken) {
        return fail(400, 'INVALID_SIGNUP_TOKEN', '가입 요청이 만료되었거나 유효하지 않습니다. 소셜 인증을 다시 진행해 주세요.');
      }
      const consentError = signupConsentError(body);
      if (consentError) return consentError;
      issuedSignupToken = null;
      setSessionScenario({ session: 'onboarding', stage: 'intro' });
      return ok({ accessToken: mswAccessToken });
    }),
    // 가입 취소: 서버처럼 토큰과 상관없이 204다. 받은 토큰이 마지막 토큰이면 더 받지 않는다.
    http.post('*/api/auth/signup/cancel', async ({ request }) => {
      const body = (await request.json()) as { signupToken?: unknown } | null;
      if (body?.signupToken === issuedSignupToken) issuedSignupToken = null;
      return new HttpResponse(null, { status: 204 });
    }),
    // 기존 회원의 만 14세 확인. 확인하면 서버 단계가 원래 단계로 돌아간다.
    http.put('*/api/users/me/age-confirmation', async ({ request }) => {
      const body = (await request.json()) as { ageConfirmed?: unknown; ageDocumentVersion?: unknown } | null;
      if (body?.ageConfirmed !== true) return fail(400, 'INVALID_INPUT', '만 14세 이상 확인이 필요합니다.');
      if (body.ageDocumentVersion !== '1.0') return fail(409, 'CONSENT_VERSION_CONFLICT', '동의 문서 버전이 최신이 아닙니다.');
      const scenario = getSessionScenario();
      if (scenario.session === 'certified') setSessionScenario({ session: 'certified' });
      return new HttpResponse(null, { status: 204 });
    }),
    http.post('*/api/auth/logout', ({ request }) => {
      // scope=token: 헤더의 접근 토큰 세션만 끊고 재발급 쿠키는 건드리지 않는다. 이 가짜 서버의 세션은 하나라, 그 세션의 토큰일 때만 비로그인으로 돌린다.
      if (new URL(request.url).searchParams.get('scope') === 'token') {
        if (request.headers.get('Authorization') === `Bearer ${mswAccessToken}`) setSessionScenario({ session: 'anonymous' });
        return ok(null);
      }
      setSessionScenario({ session: 'anonymous' });
      return ok(null);
    }),
    http.delete('*/api/users/me', () => {
      setSessionScenario({ session: 'anonymous' });
      return ok(null);
    }),
  ];
}

export const authHandlers = createAuthHandlers();
