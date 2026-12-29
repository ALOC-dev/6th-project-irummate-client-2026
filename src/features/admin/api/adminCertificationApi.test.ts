import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { isAppError, registerAuthHandlers } from '@shared/api';
import { MSW_ADMIN_CERTIFICATION_IDS as IDS } from '@test/msw/fixtures/admin';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';

import {
  ADMIN_CERTIFICATION_ERROR_CODES,
  ADMIN_CERTIFICATIONS_PAGE_SIZE,
  approveCertification,
  getCertification,
  getCertifications,
  rejectCertification,
} from './adminCertificationApi';

const requests: string[] = [];
const bodies: unknown[] = [];

beforeEach(() => {
  registerAuthHandlers({
    getAccessToken: () => mswAccessToken,
    setAccessToken: () => {},
    clearAccessToken: () => {},
    onAuthExpired: () => {},
    onTokenRefreshed: () => {},
  });
  setSessionScenario({ session: 'admin' });
  requests.length = 0;
  bodies.length = 0;
  server.events.on('request:start', async ({ request }) => {
    const url = new URL(request.url);
    requests.push(`${request.method} ${url.pathname}${url.search}`);
    if (request.method === 'PATCH') bodies.push(await request.clone().json().catch(() => null));
  });
});

afterEach(() => {
  server.events.removeAllListeners('request:start');
});

async function errorOf(promise: Promise<unknown>): Promise<{ status?: number; code?: string } | 'no-error'> {
  try {
    await promise;
  } catch (error) {
    return isAppError(error) ? { status: error.status, code: error.code } : { code: 'not-app-error' };
  }
  return 'no-error';
}

describe('getCertifications', () => {
  it('상태 필터와 페이지를 쿼리로 보내고 대기 건만 최근순으로 읽는다', async () => {
    const page = await getCertifications({ status: 'PENDING' }, 0);
    expect(requests).toEqual([`GET /api/admin/certifications?status=PENDING&page=0&size=${ADMIN_CERTIFICATIONS_PAGE_SIZE}`]);
    expect(page.certifications.map((item) => item.certificationId)).toEqual([
      IDS.pending,
      IDS.pendingResubmitted,
      IDS.pendingLastSemester,
    ]);
    expect(page).toMatchObject({ totalElements: 3, hasNext: false });
  });

  it('필터가 없으면 쿼리에 넣지 않고 모든 상태(만료 포함)를 읽는다', async () => {
    const page = await getCertifications({}, 0);
    expect(requests).toEqual([`GET /api/admin/certifications?page=0&size=${ADMIN_CERTIFICATIONS_PAGE_SIZE}`]);
    expect(new Set(page.certifications.map((item) => item.status))).toEqual(
      new Set(['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED']),
    );
  });

  it('학기로 거른다', async () => {
    const page = await getCertifications({ semester: '2026-1' }, 0);
    expect(page.certifications.map((item) => item.certificationId)).toEqual([IDS.pendingLastSemester, IDS.expired]);
  });

  it('학기 형식이 틀리면 서버가 400', async () => {
    expect(await errorOf(getCertifications({ semester: '2026-3' }, 0))).toEqual({ status: 400, code: 'INVALID_INPUT' });
  });

  it('목록 항목에는 사진 주소가 없다', async () => {
    const page = await getCertifications({}, 0);
    expect(page.certifications[0]).not.toHaveProperty('imageUrl');
  });

  it('관리자가 아니면 403 FORBIDDEN', async () => {
    setSessionScenario({ session: 'certified' });
    expect(await errorOf(getCertifications({}, 0))).toEqual({ status: 403, code: 'FORBIDDEN' });
  });
});

describe('getCertification', () => {
  it('상세를 열 때마다 새 사진 주소를 받는다(5분 만료)', async () => {
    const first = await getCertification(IDS.pending);
    const second = await getCertification(IDS.pending);
    expect(first.imageUrl).toMatch(/^https:\/\//);
    expect(second.imageUrl).not.toBe(first.imageUrl);
    expect(first).toMatchObject({ version: 0, status: 'PENDING', nickname: null });
  });

  it('반려 건은 사유를 읽고, 심사가 끝난 건은 사진 주소가 없다', async () => {
    const rejected = await getCertification(IDS.rejected);
    expect(rejected.adminComment).toBe('사진에서 호실 번호가 보이지 않습니다.');
    expect(rejected.imageUrl).toBeNull();
  });

  it('형식이 틀린 ID는 400, 없는 ID는 404', async () => {
    expect(await errorOf(getCertification('not-a-uuid'))).toEqual({ status: 400, code: 'INVALID_INPUT' });
    expect(await errorOf(getCertification('00000000-0000-4000-8000-000000000099'))).toEqual({
      status: 404,
      code: 'CERTIFICATION_NOT_FOUND',
    });
  });
});

describe('approveCertification', () => {
  it('상세의 version을 expectedVersion으로 보내고, 승인되면 버전이 오르고 대기 목록에서 빠진다', async () => {
    const detail = await getCertification(IDS.pendingResubmitted);
    const approved = await approveCertification(IDS.pendingResubmitted, detail.version);
    expect(bodies).toEqual([{ expectedVersion: 3 }]);
    expect(approved).toMatchObject({ status: 'APPROVED', version: 4, expiresAt: '2026-12-31T23:59:59', imageUrl: null });
    const pending = await getCertifications({ status: 'PENDING' }, 0);
    expect(pending.certifications.map((item) => item.certificationId)).not.toContain(IDS.pendingResubmitted);
  });

  it.each([
    ['버전이 다르면', IDS.pending, 7, ADMIN_CERTIFICATION_ERROR_CODES.updateConflict],
    ['이미 처리된 건은', IDS.approved, 1, ADMIN_CERTIFICATION_ERROR_CODES.alreadyProcessed],
    ['지난 학기 건은', IDS.pendingLastSemester, 0, ADMIN_CERTIFICATION_ERROR_CODES.semesterMismatch],
  ])('%s 409', async (_, id, version, code) => {
    expect(await errorOf(approveCertification(id, version))).toEqual({ status: 409, code });
  });

  it('두 번 승인하면 두 번째는 이미 처리됨(버전보다 먼저 검사)', async () => {
    await approveCertification(IDS.pending, 0);
    expect(await errorOf(approveCertification(IDS.pending, 0))).toEqual({
      status: 409,
      code: ADMIN_CERTIFICATION_ERROR_CODES.alreadyProcessed,
    });
  });
});

describe('rejectCertification', () => {
  it('버전과 반려 사유를 보내고 REJECTED와 사유를 읽는다', async () => {
    const rejected = await rejectCertification(IDS.pending, 0, '사진이 흐립니다.');
    expect(bodies).toEqual([{ expectedVersion: 0, adminComment: '사진이 흐립니다.' }]);
    expect(rejected).toMatchObject({ status: 'REJECTED', adminComment: '사진이 흐립니다.', version: 1 });
  });

  it('지난 학기 대기 건도 반려할 수 있다(학기 검사는 승인만)', async () => {
    expect((await rejectCertification(IDS.pendingLastSemester, 0, '지난 학기 요청')).status).toBe('REJECTED');
  });

  it('빈 사유는 서버가 400', async () => {
    expect(await errorOf(rejectCertification(IDS.pending, 0, ' '))).toEqual({ status: 400, code: 'INVALID_INPUT' });
  });
});
