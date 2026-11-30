import { http, HttpResponse, type HttpHandler } from 'msw';

import { mswAccessToken, serverUserBase } from '../fixtures/session';
import { getSessionScenario, setSessionScenario } from '../scenarios/session';
import { fail, ok } from './envelope';

// profile 핸들러 (iaruok 담당). 이 feature 담당자만 이 파일을 고친다.
// 서버 UserController(/api/users/me, /api/users/details) 흉내. 개인정보는 가짜 값이다.

export const mswUserDetail = {
  realName: '테스트',
  studentId: '2026000000',
  age: 21,
  gender: 'FEMALE',
  department: '컴퓨터과학부',
  phoneNumber: '010-0000-0000',
};

const EMPTY_DETAIL = { realName: null, studentId: null, age: null, gender: null, department: null, phoneNumber: null };

// 약관·소개·기본 정보 단계는 아직 기본 정보가 없고, 그 뒤 단계는 있다.
function hasDetails(): boolean {
  const scenario = getSessionScenario();
  if (scenario.session === 'anonymous') return false;
  return scenario.session !== 'onboarding' || scenario.stage === 'certification';
}

// 성별은 심사 중·승인된 인증이 없을 때(가입 중)만 바꿀 수 있다. 서버에 요청한 규칙이다(서버는 아직 성별 수정을 모두 막는다).
function canChangeGender(): boolean {
  return getSessionScenario().session === 'onboarding';
}

function authorized(request: Request): boolean {
  return request.headers.get('Authorization') === `Bearer ${mswAccessToken}`;
}

interface DetailsBody {
  realName?: unknown;
  studentId?: unknown;
  age?: unknown;
  gender?: unknown;
  department?: unknown;
  phoneNumber?: unknown;
}

function underAge(age: unknown): boolean {
  return typeof age === 'number' && age < 14;
}

export const profileHandlers: HttpHandler[] = [
  http.get('*/api/users/me', ({ request }) => {
    if (!authorized(request)) return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    return ok({
      nickname: serverUserBase.nickname,
      email: null,
      profileImageUrl: null,
      role: serverUserBase.role,
      status: serverUserBase.status,
      detail: hasDetails() ? mswUserDetail : EMPTY_DETAIL,
    });
  }),

  // 기본 정보 단계였으면 인증 단계로 넘긴다(가짜 서버에 기록된 것처럼).
  http.post('*/api/users/details', async ({ request }) => {
    if (!authorized(request)) return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    if (hasDetails()) return fail(409, 'DETAILS_ALREADY_EXISTS', '이미 필수 정보가 등록된 상태입니다.');
    const body = (await request.json()) as DetailsBody;
    if (underAge(body.age)) return fail(400, 'AGE_REQUIREMENT_NOT_MET', '만 14세 이상만 가입할 수 있습니다.');
    const scenario = getSessionScenario();
    if (scenario.session === 'onboarding' && scenario.stage === 'profile') {
      setSessionScenario({ session: 'onboarding', stage: 'certification' });
    }
    return ok({ ...mswUserDetail, ...body }, 201);
  }),

  http.patch('*/api/users/details', async ({ request }) => {
    if (!authorized(request)) return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    if (!hasDetails()) return fail(404, 'USER_NOT_FOUND', '사용자를 찾을 수 없습니다.');
    const body = (await request.json()) as DetailsBody;
    if (underAge(body.age)) return fail(400, 'AGE_REQUIREMENT_NOT_MET', '만 14세 이상만 가입할 수 있습니다.');
    if (body.gender !== undefined && body.gender !== null && !canChangeGender()) {
      return HttpResponse.json(
        {
          status: 400,
          code: 'INVALID_INPUT',
          message: '입력값이 유효하지 않습니다.',
          data: null,
          errors: [{ field: 'gender', reason: '성별은 최초 등록 후 변경할 수 없습니다.' }],
        },
        { status: 400 },
      );
    }
    return ok({ ...mswUserDetail, ...body });
  }),
];
