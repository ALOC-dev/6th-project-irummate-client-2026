import { http, HttpResponse, type HttpHandler } from 'msw';

import { mswAccessToken } from '../fixtures/session';
import { getSessionScenario } from '../scenarios/session';
import { fail, ok } from './envelope';
import { hasMswFeatureConsent } from './featureConsents';

// roommate 핸들러 중 설문·매칭 기간.
// 서버 SurveyController(/api/surveys/*)와 일정 조회(GET /api/matching/config, MatchingConfigController) 흉내.
// 매칭 기간 단계는 매칭 API(roommate.ts)의 403 MATCH_NOT_OPEN·404 MATCH_DATE_NOT_FOUND에도 쓰인다.

// 매칭 기간 단계. unset은 관리자가 기간을 아직 정하지 않은 상태다.
export type MswMatchingPhase = 'beforeSurvey' | 'survey' | 'matching' | 'ended' | 'unset';

// 단계별 기간: 오늘(한국 날짜) 기준 며칠 뒤인지 [설문 시작, 매칭 시작, 매칭 종료]
const PHASE_OFFSETS: Record<Exclude<MswMatchingPhase, 'unset'>, [number, number, number]> = {
  beforeSurvey: [3, 10, 20],
  survey: [-3, 4, 14],
  matching: [-14, -7, 7],
  ended: [-30, -20, -1],
};

interface StoredSurvey {
  smokingStatus: number;
  introduce: string;
  answers: Record<string, number>;
  visibleProfileFields: string[];
  createdAt: string;
  updatedAt: string;
}

const FIXTURE_SURVEY: StoredSurvey = {
  smokingStatus: 0,
  introduce: '조용히 지내는 편이에요.',
  answers: {
    bedtime: 3,
    snoring: 1,
    sleepTalking: 1,
    organizingStyle: 2,
    eatingInRoom: 2,
    temperaturePreference: 2,
    showerFrequency: 2,
    speakerStyle: 1,
    callInRoom: 3,
  },
  visibleProfileFields: ['BEDTIME', 'SNORING'],
  createdAt: '2026-11-20T10:00:00',
  updatedAt: '2026-11-29T21:30:00',
};

// 서버 SurveyAnswers 범위(최솟값은 모두 1)
const ANSWER_MAX: Record<string, number> = {
  bedtime: 5,
  snoring: 5,
  sleepTalking: 5,
  organizingStyle: 5,
  eatingInRoom: 3,
  temperaturePreference: 3,
  showerFrequency: 4,
  speakerStyle: 3,
  callInRoom: 3,
};

let phase: MswMatchingPhase = 'matching';
let survey: StoredSurvey | null = FIXTURE_SURVEY;
// 룸메이트 최종 확정된 사용자(서버 isMatched): 설문을 고칠 수 없다.
let userMatched = false;
// 관리자가 일정 설정(PATCH /api/admin/match/config, handlers/adminOperations.ts)으로 저장한 기간.
// 있으면 일정 조회가 이 값을 준다. 설문·매칭 가능 여부 판정은 계속 phase를 따른다.
let savedPeriod: MswMatchingPeriod | null = null;

export interface MswMatchingPeriod {
  surveyStartDate: string;
  matchStartDate: string;
  matchEndDate: string;
}

export function resetMswRoommateSurvey(): void {
  phase = 'matching';
  survey = FIXTURE_SURVEY;
  userMatched = false;
  savedPeriod = null;
}

export function setMswMatchingPeriod(next: MswMatchingPeriod): void {
  savedPeriod = { ...next };
}

export function getMswMatchingPhase(): MswMatchingPhase {
  return phase;
}

export function hasMswSurvey(): boolean {
  return survey !== null;
}

export function setMswMatchingPhase(next: MswMatchingPhase): void {
  phase = next;
  savedPeriod = null;
}

// 설문을 아직 내지 않은 사용자 흉내(false), 낸 사용자(true, 기본)
export function setMswHasSurvey(next: boolean): void {
  survey = next ? FIXTURE_SURVEY : null;
}

export function setMswUserMatched(next: boolean): void {
  userMatched = next;
}

export function getMswSurvey(): StoredSurvey | null {
  return survey;
}

// 오늘(한국 날짜)에서 며칠 뒤의 'YYYY-MM-DD'
export function kstDate(daysFromToday: number): string {
  return new Date(Date.now() + 9 * 60 * 60 * 1000 + daysFromToday * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function periodResponse(current: Exclude<MswMatchingPhase, 'unset'>) {
  const [surveyStart, matchStart, matchEnd] = PHASE_OFFSETS[current];
  // 서버 형식 yyyy-MM-dd'T'HH:mm(한국 시각). 오늘과 겹치는 날이 없어 시각과 상관없이 단계가 같다.
  return {
    surveyStartDate: `${kstDate(surveyStart)}T09:00`,
    matchStartDate: `${kstDate(matchStart)}T14:30`,
    matchEndDate: `${kstDate(matchEnd)}T18:00`,
  };
}

function surveyResponse(stored: StoredSurvey) {
  return { userId: 1, isCompleted: true, ...stored };
}

type SurveyBody = Omit<StoredSurvey, 'createdAt' | 'updatedAt' | 'introduce'> & { introduce?: string };

// 요청 본문이 서버 검증(@Valid)을 통과하는지 흉내
function isValidSurveyBody(body: unknown): body is SurveyBody {
  if (typeof body !== 'object' || body === null) return false;
  const { smokingStatus, introduce, answers, visibleProfileFields } = body as Record<string, unknown>;
  if (smokingStatus !== 0 && smokingStatus !== 1) return false;
  if (introduce !== undefined && (typeof introduce !== 'string' || introduce.length > 500)) return false;
  if (typeof answers !== 'object' || answers === null) return false;
  const values = answers as Record<string, unknown>;
  for (const [key, max] of Object.entries(ANSWER_MAX)) {
    const value = values[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > max) return false;
  }
  if (!Array.isArray(visibleProfileFields) || visibleProfileFields.length < 1 || visibleProfileFields.length > 3) {
    return false;
  }
  return new Set(visibleProfileFields).size === visibleProfileFields.length;
}

// 설문 API 공통 검사: 로그인, 기본 정보 입력(@RequiresDetails)
function surveyGuard(request: Request) {
  if (request.headers.get('Authorization') !== `Bearer ${mswAccessToken}`) {
    return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
  }
  const scenario = getSessionScenario();
  if (scenario.session === 'onboarding' && scenario.stage !== 'certification') {
    return fail(403, 'USER_DETAILS_REQUIRED', '필수 정보 입력 후 인증 요청을 할 수 있습니다.');
  }
  if (!hasMswFeatureConsent('SURVEY_COLLECTION')) return fail(403, 'CONSENT_REQUIRED', '이 기능의 개인정보 동의가 필요합니다.');
  return null;
}

// 자기소개를 적었으면 자기소개 동의도 있어야 한다(SurveyService.checkConsent).
function introduceGuard(body: SurveyBody) {
  return body.introduce?.trim() && !hasMswFeatureConsent('SURVEY_INTRO_COLLECTION')
    ? fail(403, 'CONSENT_REQUIRED', '이 기능의 개인정보 동의가 필요합니다.')
    : null;
}

export const roommateSurveyHandlers: HttpHandler[] = [
  // 설문·매칭 일정 조회. 관리자가 일정을 정하지 않았으면 404(서버 MatchingPeriodProvider.getRequired).
  http.get('*/api/matching/config', ({ request }) => {
    if (request.headers.get('Authorization') !== `Bearer ${mswAccessToken}`) {
      return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    }
    if (savedPeriod) return ok(savedPeriod);
    if (phase === 'unset') return fail(404, 'MATCH_DATE_NOT_FOUND', '매칭 날짜가 설정되어 있지 않습니다.');
    return ok(periodResponse(phase));
  }),

  http.post('*/api/surveys', async ({ request }) => {
    const blocked = surveyGuard(request);
    if (blocked) return blocked;
    if (phase === 'unset') return fail(404, 'MATCH_DATE_NOT_FOUND', '매칭 날짜가 설정되어 있지 않습니다.');
    if (phase !== 'survey' && phase !== 'matching') return fail(403, 'SURVEY_NOT_OPEN', '오늘은 설문 가능 날짜가 아닙니다.');
    const body: unknown = await request.json();
    if (!isValidSurveyBody(body)) return fail(400, 'INVALID_INPUT', '입력값이 올바르지 않습니다.');
    const introduceBlocked = introduceGuard(body);
    if (introduceBlocked) return introduceBlocked;
    if (survey) return fail(409, 'SURVEY_ALREADY_SUBMITTED', '이미 설문을 제출한 상태입니다.');
    const now = `${kstDate(0)}T12:00:00`;
    survey = { ...body, introduce: body.introduce ?? '', createdAt: now, updatedAt: now };
    return ok(null, 201);
  }),

  http.get('*/api/surveys/me', ({ request }) => {
    const blocked = surveyGuard(request);
    if (blocked) return blocked;
    if (!survey) return fail(403, 'SURVEY_REQUIRED', '설문 작성이 필요합니다.');
    return ok(surveyResponse(survey));
  }),

  http.patch('*/api/surveys/me', async ({ request }) => {
    const blocked = surveyGuard(request);
    if (blocked) return blocked;
    const body: unknown = await request.json();
    if (!isValidSurveyBody(body)) return fail(400, 'INVALID_INPUT', '입력값이 올바르지 않습니다.');
    const introduceBlocked = introduceGuard(body);
    if (introduceBlocked) return introduceBlocked;
    if (!survey) return fail(403, 'SURVEY_REQUIRED', '설문 작성이 필요합니다.');
    if (userMatched) return fail(409, 'ALREADY_CONFIRMED', '이미 최종 확정된 매칭입니다.');
    if (phase === 'unset') return fail(404, 'MATCH_DATE_NOT_FOUND', '매칭 날짜가 설정되어 있지 않습니다.');
    if (phase !== 'beforeSurvey' && phase !== 'survey') {
      return fail(403, 'FORBIDDEN', '매칭 시작일 전까지만 설문을 수정할 수 있습니다.');
    }
    survey = { ...survey, ...body, introduce: body.introduce ?? '', updatedAt: `${kstDate(0)}T12:00:00` };
    return ok(surveyResponse(survey));
  }),

  // 삭제는 동의·기간과 상관없이 된다(SurveyService.delete). 성공 204.
  http.delete('*/api/surveys/me', ({ request }) => {
    if (request.headers.get('Authorization') !== `Bearer ${mswAccessToken}`) return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    const target = new URL(request.url).searchParams.get('target');
    if (target !== 'ALL' && target !== 'INTRODUCTION') return fail(400, 'INVALID_INPUT', '입력값이 올바르지 않습니다.');
    if (target === 'ALL') survey = null;
    else if (survey) survey = { ...survey, introduce: '' };
    return new HttpResponse(null, { status: 204 });
  }),
];
