import { http, type HttpHandler } from 'msw';

import {
  createMswAdminCertifications,
  createMswAdminUsers,
  MSW_ADMIN_CURRENT_SEMESTER,
  mswMonitoringSummary,
  mswMonitoringUsers,
  type MswAdminCertification,
  type MswAdminUser,
} from '../fixtures/admin';
import { mswAccessToken, mswUserId } from '../fixtures/session';
import { getSessionScenario } from '../scenarios/session';
import { fail, ok } from './envelope';

// admin 핸들러 (iaruok 담당). 이 feature 담당자만 이 파일을 고친다.
// 신고·매칭 일정·생활관 일정·FAQ·공지 발송은 adminOperations.ts에 있고, 아래 공통 검사(denyUnlessAdmin·readPage 등)를 함께 쓴다.
// 서버 AdminUserController·AdminCertificationController·AdminMonitoringController 흉내.
// 관리자 세션(?session=admin)만 통과하고, 그 밖의 로그인 사용자는 서버처럼 403 FORBIDDEN을 받는다.

export const MSW_ADMIN_IMAGE_BASE = 'https://msw-storage.test/certifications/review';

// 서버 제한
const MAX_PAGE_SIZE = 100;
const REASON_MAX_LENGTH = 500;
const SEMESTER_FORMAT = /^\d{4}-[12]$/;
const UUID_FORMAT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let users: MswAdminUser[] = createMswAdminUsers();
let certifications: MswAdminCertification[] = createMswAdminCertifications();
// 상세를 열 때마다 사진 주소가 새로 만들어지는 것(5분 서명)을 흉내 낸다.
let imageUrlCount = 0;

// 테스트마다 처음 데이터로 되돌린다(setup.ts).
export function resetMswAdmin(): void {
  users = createMswAdminUsers();
  certifications = createMswAdminCertifications();
  imageUrlCount = 0;
}

export function denyUnlessAdmin(request: Request) {
  if (request.headers.get('Authorization') !== `Bearer ${mswAccessToken}`) {
    return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
  }
  if (getSessionScenario().session !== 'admin') return fail(403, 'FORBIDDEN', '접근 권한이 없습니다.');
  return null;
}

export function invalidInput(message = '입력값이 유효하지 않습니다.') {
  return fail(400, 'INVALID_INPUT', message);
}

// page·size 쿼리 읽기. 서버처럼 page는 0 이상, size는 1~100.
export function readPage(url: URL, defaultSize: number): { page: number; size: number } | null {
  const page = Number(url.searchParams.get('page') ?? '0');
  const size = Number(url.searchParams.get('size') ?? String(defaultSize));
  if (!Number.isInteger(page) || !Number.isInteger(size) || page < 0 || size < 1 || size > MAX_PAGE_SIZE) return null;
  return { page, size };
}

export function pageOf<T>(items: T[], page: number, size: number) {
  const start = page * size;
  return {
    content: items.slice(start, start + size),
    page,
    size,
    totalElements: items.length,
    totalPages: Math.ceil(items.length / size),
    hasNext: start + size < items.length,
  };
}

function newestFirst<T extends { createdAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function userSummary(user: MswAdminUser) {
  return {
    userId: user.userId,
    email: user.email,
    nickname: user.nickname,
    realName: user.realName,
    gender: user.gender,
    profileImageUrl: user.profileImageUrl,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
  };
}

function userDetail(user: MswAdminUser) {
  return {
    ...userSummary(user),
    phoneNumber: user.phoneNumber,
    studentId: user.studentId,
    department: user.department,
    age: user.age,
    certificationStatus: user.certificationStatus,
    surveyCompleted: user.surveyCompleted,
  };
}

function certificationResponse(certification: MswAdminCertification, withImage: boolean) {
  const { hasImage, ...rest } = certification;
  imageUrlCount += withImage && hasImage ? 1 : 0;
  return {
    ...rest,
    imageUrl:
      withImage && hasImage
        ? `${MSW_ADMIN_IMAGE_BASE}/${certification.certificationId}.png?X-Amz-Expires=300&msw=${imageUrlCount}`
        : null,
  };
}

function findCertification(id: string) {
  if (!UUID_FORMAT.test(id)) return { error: invalidInput('요청 값이나 형식이 올바르지 않습니다.') };
  const certification = certifications.find((item) => item.certificationId === id);
  if (!certification) return { error: fail(404, 'CERTIFICATION_NOT_FOUND', '인증 요청을 찾을 수 없습니다.') };
  return { certification };
}

// 서버 순서: 대기 중인지 → 버전이 같은지 (승인은 → 이번 학기인지)
function reviewBlock(certification: MswAdminCertification, expectedVersion: unknown) {
  if (certification.status !== 'PENDING') return fail(409, 'CERTIFICATION_ALREADY_PROCESSED', '이미 처리된 인증 건입니다.');
  if (expectedVersion !== certification.version) {
    return fail(409, 'UPDATE_CONFLICT', '요청한 데이터가 변경되었습니다. 다시 조회 후 시도해주세요.');
  }
  return null;
}

function semesterEnd(semester: string): string {
  const [year, half] = semester.split('-');
  return half === '1' ? `${year}-06-30T23:59:59` : `${year}-12-31T23:59:59`;
}

function reviewed(certification: MswAdminCertification, change: Partial<MswAdminCertification>) {
  const next: MswAdminCertification = {
    ...certification,
    ...change,
    version: certification.version + 1,
    reviewedAt: '2026-12-29T10:00:00',
    // 서버는 심사가 끝나면 인증 사진을 지운다.
    hasImage: false,
  };
  certifications = certifications.map((item) => (item.certificationId === next.certificationId ? next : item));
  users = users.map((user) => (user.userId === next.userId ? { ...user, certificationStatus: next.status } : user));
  return next;
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
}

function validReason(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= REASON_MAX_LENGTH;
}

export const adminHandlers: HttpHandler[] = [
  // 사용자
  http.get('*/api/admin/users', ({ request }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const paging = readPage(new URL(request.url), 20);
    if (!paging) return invalidInput();
    const { content, ...info } = pageOf(newestFirst(users), paging.page, paging.size);
    return ok({ users: content.map(userSummary), ...info });
  }),

  http.get('*/api/admin/users/:userId', ({ request, params }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const user = users.find((item) => item.userId === params.userId);
    if (!user) return fail(404, 'USER_NOT_FOUND', '유저를 찾을 수 없습니다.');
    return ok(userDetail(user));
  }),

  http.patch('*/api/admin/users/:userId/ban', async ({ request, params }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const body = await readJson(request);
    if (!validReason(body.reason)) return invalidInput();
    if (body.expiresAt !== undefined && body.expiresAt !== null) return invalidInput('계정 정지는 관리자가 직접 해제합니다.');
    const user = users.find((item) => item.userId === params.userId);
    if (!user) return fail(404, 'USER_NOT_FOUND', '유저를 찾을 수 없습니다.');
    if (user.userId === mswUserId) return fail(400, 'BAD_REQUEST', '관리자는 자기 자신을 정지할 수 없습니다.');
    if (user.status === 'WITHDRAWN') return fail(403, 'FORBIDDEN', '탈퇴한 계정은 정지할 수 없습니다.');
    const next: MswAdminUser = { ...user, status: 'BANNED' };
    users = users.map((item) => (item.userId === next.userId ? next : item));
    return ok(userSummary(next));
  }),

  http.patch('*/api/admin/users/:userId/unban', ({ request, params }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const user = users.find((item) => item.userId === params.userId);
    if (!user) return fail(404, 'USER_NOT_FOUND', '유저를 찾을 수 없습니다.');
    if (user.status !== 'BANNED') return fail(400, 'BAD_REQUEST', '정지된 계정이 아닙니다.');
    const next: MswAdminUser = { ...user, status: 'ACTIVE' };
    users = users.map((item) => (item.userId === next.userId ? next : item));
    return ok(userSummary(next));
  }),

  // 기숙사 인증
  http.get('*/api/admin/certifications', ({ request }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const url = new URL(request.url);
    const paging = readPage(url, 15);
    if (!paging) return invalidInput('page는 0 이상, size는 1~100이어야 합니다.');
    const status = url.searchParams.get('status');
    const semester = url.searchParams.get('semester');
    if (status && !['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED'].includes(status)) return invalidInput();
    if (semester && !SEMESTER_FORMAT.test(semester)) return invalidInput('semester는 YYYY-1 또는 YYYY-2 형식이어야 합니다.');
    const filtered = certifications.filter(
      (item) => (!status || item.status === status) && (!semester || item.semester === semester),
    );
    const { content, ...info } = pageOf(newestFirst(filtered), paging.page, paging.size);
    // 목록에는 사진 주소를 주지 않는다(서버와 같음).
    return ok({ certifications: content.map((item) => certificationResponse(item, false)), ...info });
  }),

  http.get('*/api/admin/certifications/:certificationId', ({ request, params }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const found = findCertification(String(params.certificationId));
    if (found.error) return found.error;
    return ok(certificationResponse(found.certification, true));
  }),

  http.patch('*/api/admin/certifications/:certificationId/approve', async ({ request, params }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const body = await readJson(request);
    if (typeof body.expectedVersion !== 'number') return invalidInput();
    const found = findCertification(String(params.certificationId));
    if (found.error) return found.error;
    const blocked = reviewBlock(found.certification, body.expectedVersion);
    if (blocked) return blocked;
    if (found.certification.semester !== MSW_ADMIN_CURRENT_SEMESTER) {
      return fail(409, 'CERTIFICATION_SEMESTER_MISMATCH', '현재 학기의 인증 요청만 승인할 수 있습니다.');
    }
    const next = reviewed(found.certification, {
      status: 'APPROVED',
      expiresAt: semesterEnd(found.certification.semester),
    });
    return ok(certificationResponse(next, false));
  }),

  http.patch('*/api/admin/certifications/:certificationId/reject', async ({ request, params }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const body = await readJson(request);
    const adminComment = body.adminComment;
    if (typeof body.expectedVersion !== 'number' || !validReason(adminComment)) return invalidInput();
    const found = findCertification(String(params.certificationId));
    if (found.error) return found.error;
    const blocked = reviewBlock(found.certification, body.expectedVersion);
    if (blocked) return blocked;
    const next = reviewed(found.certification, { status: 'REJECTED', adminComment });
    return ok(certificationResponse(next, false));
  }),

  // 지표
  http.get('*/api/admin/monitoring/summary', ({ request }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    return ok(mswMonitoringSummary);
  }),

  http.get('*/api/admin/monitoring/users', ({ request }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    return ok({ users: mswMonitoringUsers });
  }),
];
