// 기숙사 인증 API. 경로는 서버 CertificationController에 맞춘다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';

import { readProofStatus, type ProofStatus } from '../model/verificationState';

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
  const response = await apiClient.get<ApiEnvelope<Record<string, unknown> | null>>('/api/certifications/me');
  const data = unwrap(response.data) ?? {};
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
export async function createUploadUrl(fileName: string, contentType: string): Promise<UploadTarget> {
  const response = await apiClient.post<ApiEnvelope<Record<string, unknown> | null>>(
    '/api/certifications/presigned-url',
    { fileName, contentType },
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
  await apiClient.post('/api/certifications', { imageKey });
}
