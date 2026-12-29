// 관리자 기숙사 인증 API. 경로·함수 이름은 서버 AdminCertificationController에 맞춘다.
// 승인·반려는 상세에서 받은 version을 expectedVersion으로 보내, 다른 관리자가 먼저 처리한 건을 덮어쓰지 않게 한다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';
import type { components } from '@shared/api/generated/schema';

import { pickKnown, readOptionalText, readPageInfo, readText, type AdminPageInfo } from './adminApiValues';

type AdminCertificationResponse = components['schemas']['AdminCertificationResponseDto'];
type AdminCertificationPageResponse = components['schemas']['AdminCertificationPageResponseDto'];
type AdminCertificationApproveRequest = components['schemas']['AdminCertificationApproveRequestDto'];
type AdminCertificationRejectRequest = components['schemas']['AdminCertificationRejectRequestDto'];

export const ADMIN_CERTIFICATION_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED'] as const;
// 서버 CertificationStatus
export type AdminCertificationStatus = (typeof ADMIN_CERTIFICATION_STATUSES)[number];

export const ADMIN_CERTIFICATION_ERROR_CODES = {
  // 상세를 연 뒤 다른 관리자가 처리해 version이 바뀜
  updateConflict: 'UPDATE_CONFLICT',
  alreadyProcessed: 'CERTIFICATION_ALREADY_PROCESSED',
  // 지난 학기 요청은 승인할 수 없음
  semesterMismatch: 'CERTIFICATION_SEMESTER_MISMATCH',
} as const;

// 서버 기본값(page 0, size 15)과 같다. size는 1~100.
export const ADMIN_CERTIFICATIONS_PAGE_SIZE = 15;
// 서버 AdminCertificationRejectRequestDto.adminComment 제한
export const ADMIN_REJECT_COMMENT_MAX_LENGTH = 500;

export interface AdminCertification {
  certificationId: string;
  version: number;
  userId: string;
  realName: string;
  nickname: string | null;
  semester: string;
  status: AdminCertificationStatus;
  adminComment: string | null;
  createdAt: string;
  reviewedAt: string | null;
  expiresAt: string | null;
}

export interface AdminCertificationDetail extends AdminCertification {
  // 인증 사진 주소. 서버가 상세를 줄 때마다 새로 만드는 5분짜리 주소라 저장해 두고 다시 쓰지 않는다.
  imageUrl: string | null;
}

export interface AdminCertificationPage extends AdminPageInfo {
  certifications: AdminCertification[];
}

export interface AdminCertificationFilter {
  // 없으면 모든 상태
  status?: AdminCertificationStatus;
  // YYYY-1 또는 YYYY-2. 없으면 모든 학기
  semester?: string;
}

function toAdminCertification(data: AdminCertificationResponse): AdminCertification | null {
  if (typeof data.certificationId !== 'string' || !data.certificationId || typeof data.version !== 'number') return null;
  const status = pickKnown<AdminCertificationStatus | 'UNKNOWN'>(data.status, ADMIN_CERTIFICATION_STATUSES, 'UNKNOWN');
  if (status === 'UNKNOWN') return null;
  return {
    certificationId: data.certificationId,
    version: data.version,
    userId: readText(data.userId),
    realName: readText(data.realName),
    nickname: readOptionalText(data.nickname),
    semester: readText(data.semester),
    status,
    adminComment: readOptionalText(data.adminComment),
    createdAt: readText(data.createdAt),
    reviewedAt: readOptionalText(data.reviewedAt),
    expiresAt: readOptionalText(data.expiresAt),
  };
}

function requireDetail(data: AdminCertificationResponse | null | undefined): AdminCertificationDetail {
  const certification = data ? toAdminCertification(data) : null;
  if (!certification) throw new Error('인증 응답을 읽을 수 없습니다.');
  return { ...certification, imageUrl: readOptionalText(data?.imageUrl) };
}

// GET /api/admin/certifications (operationId: getCertifications). 최근 요청순. 목록에는 사진 주소가 없다.
export async function getCertifications(
  filter: AdminCertificationFilter,
  page: number,
  size: number = ADMIN_CERTIFICATIONS_PAGE_SIZE,
): Promise<AdminCertificationPage> {
  const response = await apiClient.get<ApiEnvelope<AdminCertificationPageResponse | null>>('/api/admin/certifications', {
    params: { status: filter.status, semester: filter.semester, page, size },
  });
  const data: AdminCertificationPageResponse = unwrap(response.data) ?? {};
  const certifications = (data.certifications ?? [])
    .map(toAdminCertification)
    .filter((item): item is AdminCertification => item !== null);
  return { certifications, ...readPageInfo(data) };
}

// GET /api/admin/certifications/{certificationId} (operationId: getCertification)
export async function getCertification(certificationId: string): Promise<AdminCertificationDetail> {
  const response = await apiClient.get<ApiEnvelope<AdminCertificationResponse | null>>(
    `/api/admin/certifications/${encodeURIComponent(certificationId)}`,
  );
  return requireDetail(unwrap(response.data));
}

// PATCH /api/admin/certifications/{certificationId}/approve (operationId: approveCertification)
// 409: 버전 충돌(UPDATE_CONFLICT), 이미 처리됨, 지난 학기 요청
export async function approveCertification(
  certificationId: string,
  expectedVersion: number,
): Promise<AdminCertificationDetail> {
  const body: AdminCertificationApproveRequest = { expectedVersion };
  const response = await apiClient.patch<ApiEnvelope<AdminCertificationResponse | null>>(
    `/api/admin/certifications/${encodeURIComponent(certificationId)}/approve`,
    body,
  );
  return requireDetail(unwrap(response.data));
}

// PATCH /api/admin/certifications/{certificationId}/reject (operationId: rejectCertification)
// 반려 사유(adminComment)는 필수(500자). 사용자에게 반려 사유로 보인다.
export async function rejectCertification(
  certificationId: string,
  expectedVersion: number,
  adminComment: string,
): Promise<AdminCertificationDetail> {
  const body: AdminCertificationRejectRequest = { expectedVersion, adminComment };
  const response = await apiClient.patch<ApiEnvelope<AdminCertificationResponse | null>>(
    `/api/admin/certifications/${encodeURIComponent(certificationId)}/reject`,
    body,
  );
  return requireDetail(unwrap(response.data));
}
