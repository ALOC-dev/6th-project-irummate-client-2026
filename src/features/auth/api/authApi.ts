// 인증 API. 경로와 함수 이름은 서버 컨트롤러(AuthController·UserController)의 operationId에 맞춘다.
// 재발급(POST /api/auth/refresh)은 shared/api의 refreshAccessToken 한 곳에서만 만든다.
import { apiClient, AppError, publicClient, unwrap, type ApiEnvelope } from '@shared/api';

import type { AgeConfirmation } from '../model/ageConfirmation';
import { readAuthStatus, type AuthStatusUser } from '../model/authStatus';
import { readRequiredConsentsAgreed } from '../model/requiredConsents';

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

// GET /api/auth/kakao/callback?code=&ageConfirmed=&ageDocumentVersion= (operationId: kakaoCallback).
// 공개 클라이언트로 보내 재발급 쿠키를 받는다. 만 14세 확인 값이 없으면 서버가 403(AGE_CONFIRMATION_REQUIRED)이다.
// 돌려받은 접근 토큰은 저장하지 않고 넘긴다. 저장과 사용자 확인은 AuthContext의 로그인 완료가 한다.
export async function kakaoCallback(code: string, age: AgeConfirmation): Promise<string> {
  const response = await publicClient.get<ApiEnvelope<{ accessToken?: unknown } | null>>('/api/auth/kakao/callback', {
    params: { code, ageConfirmed: age.ageConfirmed, ageDocumentVersion: age.ageDocumentVersion },
  });
  return readAccessToken(unwrap(response.data));
}

// GET /api/auth/apple/nonce (operationId: appleNonce). 서버가 5분 동안 보관하고 한 번만 받아 주는 값이다.
export async function appleNonce(): Promise<string> {
  const response = await publicClient.get<ApiEnvelope<unknown>>('/api/auth/apple/nonce');
  const nonce = unwrap(response.data);
  if (typeof nonce !== 'string' || !nonce) throw new AppError({ kind: 'server' });
  return nonce;
}

export interface AppleLoginRequest extends AgeConfirmation {
  identityToken: string;
  authorizationCode: string;
  nonce: string;
}

// POST /api/auth/apple/login (operationId: appleLogin). 카카오와 같이 공개 클라이언트로 보내 재발급 쿠키를 받는다.
// 이름을 요청하지 않으므로 nickname은 보내지 않는다. 돌려받은 접근 토큰은 저장하지 않고 넘긴다.
export async function appleLogin(request: AppleLoginRequest): Promise<string> {
  const response = await publicClient.post<ApiEnvelope<{ accessToken?: unknown } | null>>(
    '/api/auth/apple/login',
    request,
  );
  return readAccessToken(unwrap(response.data));
}

// 서버가 응답 형식을 어긴 경우. 서버 오류 기본 문구를 보인다.
function readAccessToken(data: { accessToken?: unknown } | null): string {
  const accessToken = data?.accessToken;
  if (typeof accessToken !== 'string' || !accessToken) throw new AppError({ kind: 'server' });
  return accessToken;
}

// POST /api/auth/logout (operationId: logout). 서버가 재발급 쿠키의 세션을 끊고 쿠키를 지운다.
// 쿠키를 함께 보낸다(withCredentials). API가 다른 주소(test-api 등)에 있으면 쿠키 없이는 서버가 접근 토큰으로만 세션을 찾는데,
// 접근 토큰이 만료(15분)됐으면 세션을 끊지 못하고 쿠키도 남아, 앱을 다시 열면 로그인된 채로 돌아온다.
export async function logout(): Promise<void> {
  await apiClient.post('/api/auth/logout', undefined, { withCredentials: true });
}

// DELETE /api/users/me (operationId: withdraw)
export async function withdraw(): Promise<void> {
  await apiClient.delete('/api/users/me');
}
