// 인증 API. 경로와 함수 이름은 서버 컨트롤러(AuthController·UserController)의 operationId에 맞춘다.
// 재발급(POST /api/auth/refresh)은 shared/api의 refreshAccessToken 한 곳에서만 만든다.
import { apiClient, AppError, publicClient, unwrap, type ApiEnvelope } from '@shared/api';

import type { AgeConfirmation } from '../model/ageConfirmation';
import { readAuthStatus, type AuthStatusUser } from '../model/authStatus';
import { readRequiredConsentsAgreed } from '../model/requiredConsents';
import { readAccessToken, readSocialLoginResult, type SignupRequest, type SocialLoginResult } from '../model/socialLogin';

// GET /api/auth/status (operationId: status). 비로그인이면 서버가 200 + authenticated: false를 주고, 그때 null.
export async function fetchAuthStatus(): Promise<AuthStatusUser | null> {
  const response = await apiClient.get<ApiEnvelope<unknown>>('/api/auth/status');
  return readAuthStatus(unwrap(response.data));
}

// GET /api/privacy/consents/me (operationId: findMine) → 필수 동의(이용약관·개인정보 수집 등 required 항목)를 모두 했는지.
// 인증 상태 응답에는 동의 필드가 없어서, 가입 단계 판정에 필요할 때만 따로 묻는다.
export async function fetchRequiredConsentsAgreed(): Promise<boolean> {
  const response = await apiClient.get<ApiEnvelope<unknown>>('/api/privacy/consents/me');
  return readRequiredConsentsAgreed(unwrap(response.data));
}

// GET /api/auth/kakao/callback?code= (operationId: kakaoCallback).
// 공개 클라이언트로 보내 재발급 쿠키를 받는다. 기존 회원은 접근 토큰, 신규 회원은 임시 가입 토큰을 받는다(이슈 #160).
// 돌려받은 토큰은 저장하지 않고 넘긴다. 저장과 사용자 확인은 훅(로그인 완료·가입 토큰 보관)이 한다.
export async function kakaoCallback(code: string): Promise<SocialLoginResult> {
  const response = await publicClient.get<ApiEnvelope<unknown>>('/api/auth/kakao/callback', { params: { code } });
  return readSocialLoginResult(unwrap(response.data));
}

// GET /api/auth/apple/nonce (operationId: appleNonce). 서버가 5분 동안 보관하고 한 번만 받아 주는 값이다.
export async function appleNonce(): Promise<string> {
  const response = await publicClient.get<ApiEnvelope<unknown>>('/api/auth/apple/nonce');
  const nonce = unwrap(response.data);
  if (typeof nonce !== 'string' || !nonce) throw new AppError({ kind: 'server' });
  return nonce;
}

export interface AppleLoginRequest {
  identityToken: string;
  authorizationCode: string;
  nonce: string;
}

// POST /api/auth/apple/login (operationId: appleLogin). 카카오와 같이 공개 클라이언트로 보내 재발급 쿠키를 받는다.
// 이름을 요청하지 않으므로 nickname은 보내지 않는다. 응답은 카카오와 같다(기존 회원 접근 토큰, 신규 회원 가입 토큰).
export async function appleLogin(request: AppleLoginRequest): Promise<SocialLoginResult> {
  const response = await publicClient.post<ApiEnvelope<unknown>>('/api/auth/apple/login', request);
  return readSocialLoginResult(unwrap(response.data));
}

export interface ReviewLoginRequest {
  email: string;
  password: string;
}

// POST /api/auth/review/login (operationId: reviewLogin). 스토어 심사 계정 전용. 가입 분기 없이 접근 토큰과 재발급 쿠키를 받는다.
export async function reviewLogin(request: ReviewLoginRequest): Promise<string> {
  const response = await publicClient.post<ApiEnvelope<unknown>>('/api/auth/review/login', request);
  return readAccessToken(unwrap(response.data));
}

// POST /api/auth/signup. 임시 가입 토큰과 만 14세 확인·필수 약관 동의를 보내 가입한다. 성공하면 계정이 생기고 접근 토큰을 준다.
// 로그인과 같이 공개 클라이언트로 보내 재발급 쿠키를 받는다. 토큰이 만료됐거나 무효면 400(INVALID_SIGNUP_TOKEN)이다.
export async function signup(request: SignupRequest): Promise<string> {
  const response = await publicClient.post<ApiEnvelope<unknown>>('/api/auth/signup', request);
  return readAccessToken(unwrap(response.data));
}

// POST /api/auth/signup/cancel. 가입을 그만둘 때 임시 가입 기록을 바로 지운다(Apple은 연결 해제를 앞당김). 성공은 204.
// 보내지 않아도 서버가 10분 뒤 정리하므로 실패는 부른 쪽이 무시한다.
export async function cancelSignup(signupToken: string): Promise<void> {
  await publicClient.post('/api/auth/signup/cancel', { signupToken });
}

// PUT /api/users/me/age-confirmation. 만 14세 확인 기록이 없는 기존 회원(서버 단계 AGE_CONFIRMATION)이 한 번 보낸다.
export async function confirmAge(age: AgeConfirmation): Promise<void> {
  await apiClient.put('/api/users/me/age-confirmation', age);
}

// POST /api/auth/logout (operationId: logout). 서버가 재발급 쿠키의 세션을 끊고 쿠키를 지운다.
// 쿠키를 함께 보낸다(withCredentials). API가 다른 주소(test-api 등)에 있으면 쿠키 없이는 서버가 접근 토큰으로만 세션을 찾는데,
// 접근 토큰이 만료(15분)됐으면 세션을 끊지 못하고 쿠키도 남아, 앱을 다시 열면 로그인된 채로 돌아온다.
export async function logout(): Promise<void> {
  await apiClient.post('/api/auth/logout', undefined, { withCredentials: true });
}

// POST /api/auth/logout?scope=token (operationId: logout). 헤더의 접근 토큰이 가리키는 세션만 끊는다. 성공은 200이고 여러 번 보내도 같다.
// 재발급 쿠키는 읽지도 지우지도 않는다(응답에 쿠키 없음). 늦게 온 로그인 응답이 만든 세션을 끊을 때 쓴다(ADR 0030).
// 지금 로그인한 사용자의 토큰이 붙지 않게 공개 클라이언트에 토큰을 직접 붙여 보낸다. 401이어도 재발급하지 않는다.
export async function logoutTokenScope(accessToken: string): Promise<void> {
  await publicClient.post('/api/auth/logout', undefined, {
    params: { scope: 'token' },
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

// DELETE /api/users/me (operationId: withdraw)
export async function withdraw(): Promise<void> {
  await apiClient.delete('/api/users/me');
}
