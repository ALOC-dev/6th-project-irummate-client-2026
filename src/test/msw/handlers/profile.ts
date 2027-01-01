import { http, HttpResponse, type HttpHandler } from 'msw';

import { mswAccessToken, serverUserBase } from '../fixtures/session';
import { getSessionScenario, setSessionScenario } from '../scenarios/session';
import { fail, ok } from './envelope';
import { consumeMswPhoneVerification, isMswPhoneNumberInUse } from './phoneVerification';

// profile 핸들러.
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
  return scenario.session !== 'onboarding' || scenario.stage === 'certification' || scenario.stage === 'nickname';
}

// 이미 다른 사용자가 쓰는 닉네임(가짜 서버 기록)
export const MSW_TAKEN_NICKNAMES: readonly string[] = ['이룸매이트', '룸메찾아요'];
// 서버와 같은 입력 규칙: 한글·영문·숫자 2~10자(앞뒤 공백도 거절)
const NICKNAME_RULE = /^[가-힣a-zA-Z0-9]{2,10}$/;
// 서버 PROFILE_AVATAR_PATTERN과 같은 규칙: 이루매 파일 이름 1~53번
const PROFILE_AVATAR_RULE = /^profile-avatar-([1-9]|[1-4][0-9]|5[0-3])\.png$/;

// 이 사용자가 정한 닉네임(가짜 서버 기록). 서버처럼 가입 때는 비어 있다.
let savedNickname: string | null = null;

export function resetMswNickname(): void {
  savedNickname = null;
}

// 이 사용자가 고른 이루매(가짜 서버 기록). 고르지 않았으면 null이다.
let savedProfileImageUrl: string | null = null;

export function resetMswProfileImage(): void {
  savedProfileImageUrl = null;
}

// 지금 서버 닉네임. 가입 중이면 null, 가입을 마친 시나리오는 정한 닉네임(없으면 기본값)이다.
export function currentMswNickname(): string | null {
  if (getSessionScenario().session === 'onboarding') return null;
  return savedNickname ?? serverUserBase.nickname;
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
  verificationId?: unknown;
}

function underAge(age: unknown): boolean {
  return typeof age === 'number' && age < 14;
}

export const profileHandlers: HttpHandler[] = [
  http.get('*/api/users/me', ({ request }) => {
    if (!authorized(request)) return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    return ok({
      nickname: currentMswNickname(),
      email: null,
      profileImageUrl: savedProfileImageUrl,
      role: serverUserBase.role,
      status: serverUserBase.status,
      detail: hasDetails() ? mswUserDetail : EMPTY_DETAIL,
    });
  }),

  // 기본 정보 단계였으면 기숙사 인증 단계로 넘긴다(가짜 서버에 기록된 것처럼).
  http.post('*/api/users/details', async ({ request }) => {
    if (!authorized(request)) return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    if (hasDetails()) return fail(409, 'DETAILS_ALREADY_EXISTS', '이미 필수 정보가 등록된 상태입니다.');
    const body = (await request.json()) as DetailsBody;
    if (underAge(body.age)) return fail(400, 'AGE_REQUIREMENT_NOT_MET', '만 14세 이상만 가입할 수 있습니다.');
    if (isMswPhoneNumberInUse(body.phoneNumber)) return fail(409, 'PHONE_NUMBER_ALREADY_IN_USE', '이미 가입에 사용된 전화번호입니다.');
    if (!consumeMswPhoneVerification(body.phoneNumber, body.verificationId)) {
      return fail(403, 'PHONE_VERIFICATION_REQUIRED', '저장할 휴대폰 번호를 먼저 인증해 주세요.');
    }
    const scenario = getSessionScenario();
    // 소개를 건너뛴 것은 기기에만 남아 가짜 서버의 단계는 intro일 수 있다.
    if (scenario.session === 'onboarding' && (scenario.stage === 'intro' || scenario.stage === 'profile')) {
      setSessionScenario({ session: 'onboarding', stage: 'certification' });
    }
    return ok({ ...mswUserDetail, ...body }, 201);
  }),

  // 프로필 이미지: 이루매 파일 이름만 받는다(위반 400). 몇 번이든 바꿀 수 있다.
  // 닉네임 설정: 규칙 위반 400, 이미 정했으면 409 NICKNAME_ALREADY_SET, 다른 사람이 쓰는 닉네임 409 DUPLICATE_NICKNAME.
  // 한 번만 정할 수 있다. 정하면 가입을 마친 것이라 인증을 요청했으면 심사 중, 건너뛰었으면 미인증이 된다.
  http.patch('*/api/users/me', async ({ request }) => {
    if (!authorized(request)) return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    const body = (await request.json()) as { nickname?: unknown; profileImageUrl?: unknown };
    if (body.profileImageUrl !== undefined && body.profileImageUrl !== null) {
      if (typeof body.profileImageUrl !== 'string' || !PROFILE_AVATAR_RULE.test(body.profileImageUrl)) {
        return fail(400, 'INVALID_INPUT', 'profileImageUrl은 공백일 수 없습니다.');
      }
    }
    if (body.nickname === undefined || body.nickname === null) {
      if (typeof body.profileImageUrl === 'string') savedProfileImageUrl = body.profileImageUrl;
      return ok({ nickname: currentMswNickname(), profileImageUrl: savedProfileImageUrl });
    }
    if (typeof body.nickname !== 'string' || !NICKNAME_RULE.test(body.nickname)) {
      return fail(400, 'INVALID_INPUT', '닉네임은 한글·영문·숫자 2~10자여야 합니다.');
    }
    if (currentMswNickname() !== null) return fail(409, 'NICKNAME_ALREADY_SET', 'Nickname can only be set once.');
    const wanted = body.nickname.toLowerCase();
    if (MSW_TAKEN_NICKNAMES.some((taken) => taken.toLowerCase() === wanted)) {
      return fail(409, 'DUPLICATE_NICKNAME', '이미 사용 중인 닉네임입니다.');
    }
    savedNickname = body.nickname;
    if (typeof body.profileImageUrl === 'string') savedProfileImageUrl = body.profileImageUrl;
    const scenario = getSessionScenario();
    if (scenario.session === 'onboarding' && scenario.stage === 'nickname') setSessionScenario({ session: 'pending' });
    else if (scenario.session === 'onboarding' && scenario.stage === 'certification') setSessionScenario({ session: 'uncertified' });
    return ok({ nickname: savedNickname, profileImageUrl: savedProfileImageUrl });
  }),

  http.patch('*/api/users/details', async ({ request }) => {
    if (!authorized(request)) return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    if (!hasDetails()) return fail(404, 'USER_NOT_FOUND', '사용자를 찾을 수 없습니다.');
    const body = (await request.json()) as DetailsBody;
    if (underAge(body.age)) return fail(400, 'AGE_REQUIREMENT_NOT_MET', '만 14세 이상만 가입할 수 있습니다.');
    // 번호를 바꿀 때만 중복·인증을 확인한다(보내지 않은 칸은 그대로다).
    if (body.phoneNumber !== undefined && isMswPhoneNumberInUse(body.phoneNumber)) {
      return fail(409, 'PHONE_NUMBER_ALREADY_IN_USE', '이미 가입에 사용된 전화번호입니다.');
    }
    if (body.phoneNumber !== undefined && !consumeMswPhoneVerification(body.phoneNumber, body.verificationId)) {
      return fail(403, 'PHONE_VERIFICATION_REQUIRED', '저장할 휴대폰 번호를 먼저 인증해 주세요.');
    }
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
