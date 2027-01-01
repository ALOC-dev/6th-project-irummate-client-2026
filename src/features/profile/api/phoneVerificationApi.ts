// 전화번호 문자 인증 API. 경로와 필드 이름은 서버 PhoneVerificationController·docs/phone-verification-app-integration.md와 같다.
// 요청·응답 타입은 서버 생성 타입(StartRequest·Challenge·ConfirmResponse)을 쓰고, 값은 한 번 더 확인해서 읽는다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';
import type { components } from '@shared/api/generated/schema';

import {
  parseExpiresAt,
  type PhoneVerificationChallenge,
  type PhoneVerificationConfirmResult,
  type PhoneVerificationStatus,
} from '../model/phoneVerification';

type StartRequest = components['schemas']['StartRequest'];
type ChallengeResponse = components['schemas']['Challenge'];
type ConfirmResponse = components['schemas']['ConfirmResponse'];

// POST /api/users/phone-verifications (operationId: start)
// 같은 번호의 유효한 요청이 있으면 기존 요청을 돌려준다. 새 발급은 계정당 60초에 한 번(429 PHONE_VERIFICATION_RATE_LIMIT).
// 다른 계정이 쓰는 번호면 409 PHONE_NUMBER_ALREADY_IN_USE, 인증을 쓸 수 없으면 503 PHONE_VERIFICATION_UNAVAILABLE.
export async function startPhoneVerification(phoneNumber: string): Promise<PhoneVerificationChallenge> {
  const body: StartRequest = { phoneNumber };
  const response = await apiClient.post<ApiEnvelope<ChallengeResponse | null>>('/api/users/phone-verifications', body);
  const data: ChallengeResponse = unwrap(response.data) ?? {};
  const { verificationId, recipient, messageBody } = data;
  if (typeof verificationId !== 'string' || typeof recipient !== 'string' || typeof messageBody !== 'string') {
    throw new Error('전화번호 인증 응답을 읽을 수 없습니다.');
  }
  return { verificationId, recipient, messageBody, expiresAt: parseExpiresAt(data.expiresAt, Date.now()) };
}

const STATUSES: readonly PhoneVerificationStatus[] = ['PENDING', 'VERIFIED', 'EXPIRED'];

// POST /api/users/phone-verifications/{verificationId}/confirm (operationId: confirm). 본문 없음.
// 같은 요청은 5초 간격(429 PHONE_VERIFICATION_RATE_LIMIT), 최대 5회까지 확인한다(넘으면 EXPIRED).
export async function confirmPhoneVerification(verificationId: string): Promise<PhoneVerificationConfirmResult> {
  const response = await apiClient.post<ApiEnvelope<ConfirmResponse | null>>(
    `/api/users/phone-verifications/${encodeURIComponent(verificationId)}/confirm`,
  );
  // 생성 타입은 세 값만 적지만, 서버가 새 값을 보낼 수 있어 모르는 값으로 보고 확인한다.
  const status: unknown = unwrap(response.data)?.status;
  // 모르는 값은 UNKNOWN으로 돌려준다(문자가 안 왔다는 PENDING과 나눈다). 완료 표시는 VERIFIED일 때만 한다.
  return STATUSES.find((item) => item === status) ?? 'UNKNOWN';
}
