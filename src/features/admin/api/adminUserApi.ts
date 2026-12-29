// 관리자 사용자 API. 경로·함수 이름은 서버 AdminUserController(getUsers·getUser·banUser·unbanUser)에 맞춘다.
// 모든 /api/admin/** 요청은 관리자만 통과하고, 그 밖의 계정은 403(FORBIDDEN)을 받는다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';
import type { components } from '@shared/api/generated/schema';

import { pickKnown, readOptionalText, readPageInfo, readText, type AdminPageInfo } from './adminApiValues';

type AdminUserResponse = components['schemas']['AdminUserResponseDto'];
type AdminUsersResponse = components['schemas']['AdminUsersResponseDto'];
type AdminUserDetailResponse = components['schemas']['AdminUserDetailResponseDto'];
type AdminUserBanRequest = components['schemas']['AdminUserBanRequestDto'];

export const ADMIN_USER_STATUSES = ['ACTIVE', 'BANNED', 'WITHDRAWN'] as const;
// 서버 UserStatus. 모르는 값은 UNKNOWN으로 둔다.
export type AdminUserStatus = (typeof ADMIN_USER_STATUSES)[number] | 'UNKNOWN';

// 서버 기본값(page 0, size 20)과 같다. size는 1~100.
export const ADMIN_USERS_PAGE_SIZE = 20;
// 서버 AdminUserBanRequestDto.reason 제한
export const ADMIN_BAN_REASON_MAX_LENGTH = 500;

export interface AdminUser {
  userId: string;
  email: string;
  nickname: string | null;
  realName: string;
  gender: string;
  profileImageUrl: string | null;
  role: string;
  status: AdminUserStatus;
  createdAt: string;
}

// 상세에만 오는 값. 전화번호·학번은 가리지 않은 값으로 온다(관리자 화면에서 그대로 보여 주기로 함).
// 로그·오류 기록에 남기지 않는다(AGENTS.md).
export interface AdminUserDetail extends AdminUser {
  phoneNumber: string;
  studentId: string;
  department: string;
  age: number | null;
  // 서버가 계산한 이번 학기 인증 상태(예: NONE·PENDING·APPROVED). 화면 표시용이라 문자열 그대로 둔다.
  certificationStatus: string;
  surveyCompleted: boolean;
}

export interface AdminUserPage extends AdminPageInfo {
  users: AdminUser[];
}

function toAdminUser(data: AdminUserResponse): AdminUser | null {
  if (typeof data.userId !== 'string' || !data.userId) return null;
  return {
    userId: data.userId,
    email: readText(data.email),
    nickname: readOptionalText(data.nickname),
    realName: readText(data.realName),
    gender: readText(data.gender),
    profileImageUrl: readOptionalText(data.profileImageUrl),
    role: readText(data.role),
    status: pickKnown<AdminUserStatus>(data.status, ADMIN_USER_STATUSES, 'UNKNOWN'),
    createdAt: readText(data.createdAt),
  };
}

function requireAdminUser(data: AdminUserResponse | null | undefined): AdminUser {
  const user = data ? toAdminUser(data) : null;
  if (!user) throw new Error('사용자 응답을 읽을 수 없습니다.');
  return user;
}

// GET /api/admin/users (operationId: getUsers). 가입일 최신순 고정, 검색·필터는 서버에 없다.
export async function getUsers(page: number, size: number = ADMIN_USERS_PAGE_SIZE): Promise<AdminUserPage> {
  const response = await apiClient.get<ApiEnvelope<AdminUsersResponse | null>>('/api/admin/users', {
    params: { page, size },
  });
  const data: AdminUsersResponse = unwrap(response.data) ?? {};
  const users = (data.users ?? []).map(toAdminUser).filter((user): user is AdminUser => user !== null);
  return { users, ...readPageInfo(data) };
}

// GET /api/admin/users/{userId} (operationId: getUser)
export async function getUser(userId: string): Promise<AdminUserDetail> {
  const response = await apiClient.get<ApiEnvelope<AdminUserDetailResponse | null>>(
    `/api/admin/users/${encodeURIComponent(userId)}`,
  );
  const data = unwrap(response.data);
  const user = requireAdminUser(data);
  return {
    ...user,
    phoneNumber: readText(data?.phoneNumber),
    studentId: readText(data?.studentId),
    department: readText(data?.department),
    age: typeof data?.age === 'number' ? data.age : null,
    certificationStatus: readText(data?.certificationStatus),
    surveyCompleted: data?.surveyCompleted === true,
  };
}

// PATCH /api/admin/users/{userId}/ban (operationId: banUser)
// 사유는 필수(500자). 정지 기간은 받지 않는다: 서버는 expiresAt을 보내면 400으로 거절하고, 정지는 관리자가 직접 해제한다.
// 자기 자신은 400, 탈퇴한 계정은 403, 없는 사용자는 404.
export async function banUser(userId: string, reason: string): Promise<AdminUser> {
  const body: AdminUserBanRequest = { reason };
  const response = await apiClient.patch<ApiEnvelope<AdminUserResponse | null>>(
    `/api/admin/users/${encodeURIComponent(userId)}/ban`,
    body,
  );
  return requireAdminUser(unwrap(response.data));
}

// PATCH /api/admin/users/{userId}/unban (operationId: unbanUser). 정지된 계정이 아니면 400.
export async function unbanUser(userId: string): Promise<AdminUser> {
  const response = await apiClient.patch<ApiEnvelope<AdminUserResponse | null>>(
    `/api/admin/users/${encodeURIComponent(userId)}/unban`,
  );
  return requireAdminUser(unwrap(response.data));
}
