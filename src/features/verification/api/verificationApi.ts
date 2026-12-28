// 기숙사 인증 API. 경로는 서버 CertificationController에 맞춘다.
// 응답·요청 모양은 생성 타입(OpenAPI)을 쓴다. 서버 필드 이름이 바뀌면 타입 검사에서 바로 드러난다.
// 생성 타입은 모든 필드가 선택이고 status가 string이라, 값 확인은 아래에서 따로 한다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';
import type { components } from '@shared/api/generated/schema';

import { readProofStatus, type ProofStatus } from '../model/verificationState';

type CertificationStatusResponse = components['schemas']['CertificationStatusResponseDto'];
type CertificationPresignRequest = components['schemas']['CertificationPresignRequestDto'];
type CertificationPresignResponse = components['schemas']['CertificationPresignResponseDto'];
type CertificationRequest = components['schemas']['CertificationRequestDto'];

export const VERIFICATION_ERROR_CODES = {
  alreadyExists: 'CERTIFICATION_ALREADY_EXISTS',
  uploadLimitExceeded: 'CERTIFICATION_UPLOAD_LIMIT_EXCEEDED',
} as const;

export interface MyVerification {
  status: ProofStatus;
  // 반려 사유(관리자 메모). 없으면 null
  adminComment: string | null;
}

// GET /api/certifications/me (operationId: getLatestCertificationStatus). 요청이 없으면 status가 NONE이다.
export async function getMyVerification(): Promise<MyVerification> {
  const response = await apiClient.get<ApiEnvelope<CertificationStatusResponse | null>>('/api/certifications/me');
  const data: CertificationStatusResponse = unwrap(response.data) ?? {};
  return {
    status: readProofStatus(data.status),
    adminComment: typeof data.adminComment === 'string' && data.adminComment ? data.adminComment : null,
  };
}

export interface UploadTarget {
  uploadUrl: string;
  imageKey: string;
}

// POST /api/certifications/presigned-url (operationId: createUploadUrl)
// 이번 학기에 반려·만료가 아닌 요청이 있으면 409, 5분에 5회를 넘기면 429.
// fileSize는 실제로 올릴 파일의 바이트 수다(1~5MB, 벗어나면 400). 서버가 이 크기를 업로드 주소에 서명하므로
// 실제로 올린 크기가 다르면 저장소가 403으로 거절한다.
export async function createUploadUrl(fileName: string, contentType: string, fileSize: number): Promise<UploadTarget> {
  const body: CertificationPresignRequest = { fileName, contentType, fileSize };
  const response = await apiClient.post<ApiEnvelope<CertificationPresignResponse | null>>(
    '/api/certifications/presigned-url',
    body,
  );
  const data = unwrap(response.data);
  const uploadUrl = data?.uploadUrl;
  const imageKey = data?.imageKey;
  if (typeof uploadUrl !== 'string' || typeof imageKey !== 'string') {
    throw new Error('업로드 주소 응답을 읽을 수 없습니다.');
  }
  return { uploadUrl, imageKey };
}

// POST /api/certifications (operationId: createCertification)
export async function createCertification(imageKey: string): Promise<void> {
  const body: CertificationRequest = { imageKey };
  await apiClient.post('/api/certifications', body);
}
