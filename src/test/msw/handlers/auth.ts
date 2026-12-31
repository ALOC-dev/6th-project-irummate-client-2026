import { http } from 'msw';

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
  if (scenario.session === 'certified') return { ...base, detailsCompleted: true, certificationStatus: 'APPROVED' };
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

// 서버 AuthService.requireAge와 같은 순서: 확인 없음 → 403, 문서 버전이 다름 → 409.
function ageConfirmationError(confirmed: boolean, version: unknown) {
  if (!confirmed) return fail(403, 'AGE_CONFIRMATION_REQUIRED', '만 14세 이상 확인이 필요합니다.');
  if (version !== '1.0') return fail(409, 'CONSENT_VERSION_CONFLICT', '동의 문서 버전이 최신이 아닙니다.');
  return null;
}

const MSW_APPLE_NONCE_PREFIX = 'msw-apple-nonce-';
let appleNonceCount = 0;
let issuedAppleNonce: string | null = null;

interface AuthHandlerOptions {
  // 테스트에서 재발급을 일부러 실패시킬 때 'fail'
  refresh?: 'ok' | 'fail';
}

// 인증 API 흉내: 재발급·상태 조회·카카오 코드 교환·Apple 로그인·로그아웃·탈퇴 (2학기 서버 경로·응답 모양)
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
    // 로그인하면 비로그인 시나리오를 인증 완료로 바꾼다(가짜 서버에 사용자가 생긴 것처럼).
    // 로그아웃·탈퇴하면 비로그인으로 돌린다. 개발 서버에서 로그인 → 로그아웃을 이어서 시험할 수 있다.
    // 서버처럼 만 14세 확인 값(ageConfirmed=true, ageDocumentVersion=1.0)이 없으면 403이다.
    http.get('*/api/auth/kakao/callback', ({ request }) => {
      const query = new URL(request.url).searchParams;
      const ageError = ageConfirmationError(query.get('ageConfirmed') === 'true', query.get('ageDocumentVersion'));
      if (ageError) return ageError;
      if (getSessionScenario().session === 'anonymous') setSessionScenario({ session: 'certified' });
      return ok({ accessToken: mswAccessToken });
    }),
    // Apple 로그인: nonce를 주고, 로그인 요청의 nonce가 마지막으로 준 값과 같을 때만 받아 준다(서버처럼 한 번만).
    http.get('*/api/auth/apple/nonce', () => {
      issuedAppleNonce = `${MSW_APPLE_NONCE_PREFIX}${++appleNonceCount}`;
      return ok(issuedAppleNonce);
    }),
    http.post('*/api/auth/apple/login', async ({ request }) => {
      const body = (await request.json()) as { nonce?: unknown; ageConfirmed?: unknown; ageDocumentVersion?: unknown } | null;
      const ageError = ageConfirmationError(body?.ageConfirmed === true, body?.ageDocumentVersion);
      if (ageError) return ageError;
      if (!issuedAppleNonce || body?.nonce !== issuedAppleNonce) {
        return fail(401, 'UNAUTHORIZED', '유효하지 않거나 사용한 Apple nonce입니다.');
      }
      issuedAppleNonce = null;
      if (getSessionScenario().session === 'anonymous') setSessionScenario({ session: 'certified' });
      return ok({ accessToken: mswAccessToken });
    }),
    http.post('*/api/auth/logout', () => {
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
