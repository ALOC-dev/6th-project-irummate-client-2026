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
  return scenario.session !== 'onboarding' || scenario.stage === 'nickname' || scenario.stage === 'certification';
}

// 닉네임은 가입 중(인증 요청 전)에만 고칠 수 있다. 가입을 마치면(심사 중·승인) 409.
function canChangeNickname(): boolean {
  return getSessionScenario().session === 'onboarding';
}

// 이미 다른 사용자가 쓰는 닉네임(가짜 서버 기록)
export const MSW_TAKEN_NICKNAMES: readonly string[] = ['이룸매이트', '룸메찾아요'];

// 이 사용자의 지금 닉네임(가짜 서버 기록). 가입 때는 카카오 닉네임이 들어 있다.
let nickname = serverUserBase.nickname;

export function resetMswNickname(): void {
  nickname = serverUserBase.nickname;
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
      nickname,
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
    // 소개를 건너뛴 것은 기기에만 남아 가짜 서버의 단계는 intro일 수 있다.
    if (scenario.session === 'onboarding' && (scenario.stage === 'intro' || scenario.stage === 'profile')) {
      setSessionScenario({ session: 'onboarding', stage: 'nickname' });
    }
    return ok({ ...mswUserDetail, ...body }, 201);
  }),

  // 닉네임 설정: 공백 400, 다른 사람이 쓰는 닉네임 409 DUPLICATE_NICKNAME, 가입을 마친 뒤 409 NICKNAME_ALREADY_SET.
  // 가입 중에는 몇 번이든 고칠 수 있다. 닉네임 단계였으면 인증 단계로 넘긴다.
  http.patch('*/api/users/me', async ({ request }) => {
    if (!authorized(request)) return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    const body = (await request.json()) as { nickname?: unknown };
    if (body.nickname === undefined) return ok({ nickname: serverUserBase.nickname, profileImageUrl: null });
    if (typeof body.nickname !== 'string' || body.nickname.trim() === '') {
      return fail(400, 'INVALID_INPUT', 'nickname은 공백일 수 없습니다.');
    }
    if (!canChangeNickname()) return fail(409, 'NICKNAME_ALREADY_SET', '가입을 마친 뒤에는 닉네임을 바꿀 수 없습니다.');
    if (body.nickname.trim() !== nickname && MSW_TAKEN_NICKNAMES.includes(body.nickname.trim())) {
      return fail(409, 'DUPLICATE_NICKNAME', '이미 사용 중인 닉네임입니다.');
    }
    nickname = body.nickname.trim();
    const scenario = getSessionScenario();
    if (scenario.session === 'onboarding' && scenario.stage === 'nickname') {
      setSessionScenario({ session: 'onboarding', stage: 'certification' });
    }
    return ok({ nickname, profileImageUrl: null });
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
