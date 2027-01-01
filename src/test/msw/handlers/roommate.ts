import { http, HttpResponse, type HttpHandler } from 'msw';

import { mswAccessToken } from '../fixtures/session';
import { getSessionScenario } from '../scenarios/session';
import { isMswBlocked } from './block';
import { fail, ok } from './envelope';
import { getMswFeatureConsent, hasMswFeatureConsent, isMswContactAvailable, mswSemester } from './featureConsents';
import { getMswMatchingPhase, hasMswSurvey, kstDate, resetMswRoommateSurvey, roommateSurveyHandlers } from './roommateSurvey';

// roommate 핸들러.
// 서버 MatchingController(/api/matching/*) 흉내. 카드 상태 9가지를 모두 담아 화면이 깨지지 않는지 본다.
// 사람 정보는 가짜 값이다. 설문·매칭 기간 흉내는 roommateSurvey.ts에 있다.

type CardStatus =
  | 'RECOMMENDED'
  | 'HEART_SENT'
  | 'HEART_RECEIVED'
  | 'HEART_MATCHED'
  | 'REJECTED_BY_ME'
  | 'REJECTED_BY_OTHER'
  | 'CONFIRM_PENDING'
  | 'FINAL_CONFIRMED'
  | 'CLOSED';

interface FixtureCard {
  userId: string;
  // 0이면 오늘 추천, 1이면 어제 추천
  daysAgo: number;
  matchPercentage: number;
  matchStatus: CardStatus;
  department: string;
  preferredAnswers: { field: string; value: number }[];
}

// 서버처럼 점수 높은 순으로 둔다. 오늘 3장 + 이전 6장.
const FIXTURE: readonly FixtureCard[] = [
  { userId: 'mate-today-1', daysAgo: 0, matchPercentage: 93.5, matchStatus: 'RECOMMENDED', department: '컴퓨터과학부 · 26학번', preferredAnswers: [{ field: 'BEDTIME', value: 3 }, { field: 'SNORING', value: 1 }] },
  { userId: 'mate-today-2', daysAgo: 0, matchPercentage: 88, matchStatus: 'HEART_RECEIVED', department: '경영학부 · 25학번', preferredAnswers: [{ field: 'ORGANIZING_STYLE', value: 2 }] },
  { userId: 'mate-today-3', daysAgo: 0, matchPercentage: 81, matchStatus: 'CLOSED', department: '도시공학과 · 26학번', preferredAnswers: [] },
  { userId: 'mate-prev-1', daysAgo: 1, matchPercentage: 102, matchStatus: 'HEART_MATCHED', department: '통계학과 · 24학번', preferredAnswers: [{ field: 'BEDTIME', value: 2 }, { field: 'SHOWER_FREQUENCY', value: 2 }, { field: 'CALL_IN_ROOM', value: 3 }] },
  { userId: 'mate-prev-2', daysAgo: 1, matchPercentage: 90, matchStatus: 'CONFIRM_PENDING', department: '물리학과 · 26학번', preferredAnswers: [] },
  { userId: 'mate-prev-3', daysAgo: 1, matchPercentage: 86, matchStatus: 'FINAL_CONFIRMED', department: '건축학부 · 25학번', preferredAnswers: [] },
  { userId: 'mate-prev-4', daysAgo: 1, matchPercentage: 79, matchStatus: 'HEART_SENT', department: '영어영문학과 · 26학번', preferredAnswers: [] },
  { userId: 'mate-prev-5', daysAgo: 1, matchPercentage: 72, matchStatus: 'REJECTED_BY_ME', department: '철학과 · 26학번', preferredAnswers: [] },
  { userId: 'mate-prev-6', daysAgo: 1, matchPercentage: 70, matchStatus: 'REJECTED_BY_OTHER', department: '세무학과 · 26학번', preferredAnswers: [] },
];

export const MSW_MATE_IDS = FIXTURE.map((card) => card.userId);

// 화면이 막히는 경우 흉내: 매칭 기간이 아님, 설문 필요
export type MswMatchingBlock = 'notOpen' | 'surveyRequired' | null;

let cards = new Map<string, CardStatus>();
let block: MswMatchingBlock = null;
let recommendedToday = false;
// 추천 자격이 없어 확정 관계만 보이는 경우(인증 만료·동의 철회). 켜면 목록이 확정 카드의 이름·상태만 준다.
let confirmedOnly: { withdrawn: boolean } | null = null;

export function resetMswRoommate(): void {
  cards = new Map(FIXTURE.map((card) => [card.userId, card.matchStatus]));
  block = null;
  recommendedToday = false;
  confirmedOnly = null;
  resetMswRoommateSurvey();
}
resetMswRoommate();

export function setMswMatchingBlock(next: MswMatchingBlock): void {
  block = next;
}

export function setMswConfirmedOnly(next: { withdrawn: boolean } | null): void {
  confirmedOnly = next;
}

export function getMswCardStatus(userId: string): CardStatus | undefined {
  return cards.get(userId);
}

// 서버 LocalDateTime(한국 시각, 시간대 표시 없음) 모양으로 만든다.
function kstLocalDateTime(daysAgo: number): string {
  return `${kstDate(-daysAgo)}T09:00:00`;
}

function toResponse(card: FixtureCard) {
  return {
    userId: card.userId,
    name: '닉네임',
    withdrawn: false,
    gender: 'FEMALE',
    age: 21,
    introduce: '조용한 편이에요.',
    imageUrl: null,
    department: card.department,
    matchPercentage: card.matchPercentage,
    matchStatus: cards.get(card.userId) ?? card.matchStatus,
    matchDate: kstLocalDateTime(card.daysAgo),
    smokingStatus: 0,
    preferredAnswers: card.preferredAnswers,
  };
}

function guard(request: Request, needsMatchDate = true) {
  if (request.headers.get('Authorization') !== `Bearer ${mswAccessToken}`) {
    return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
  }
  if (getSessionScenario().session !== 'certified') {
    return fail(403, 'CERTIFICATION_REQUIRED', '기숙사 인증이 필요합니다.');
  }
  // 일정이 없으면 매칭 날짜 검사(@RequiresMatchDate)가 먼저 404를 낸다.
  if (needsMatchDate && getMswMatchingPhase() === 'unset') {
    return fail(404, 'MATCH_DATE_NOT_FOUND', '매칭 날짜가 설정되어 있지 않습니다.');
  }
  if (!['CERTIFICATION_COLLECTION', 'SURVEY_COLLECTION', 'MATCH_PROFILE_PROVISION'].every((type) => hasMswFeatureConsent(type as 'SURVEY_COLLECTION'))) {
    return fail(403, 'CONSENT_REQUIRED', '이 기능의 개인정보 동의가 필요합니다.');
  }
  if (block === 'surveyRequired' || !hasMswSurvey()) return fail(403, 'SURVEY_REQUIRED', '설문 작성이 필요합니다.');
  if (needsMatchDate && (block === 'notOpen' || getMswMatchingPhase() !== 'matching')) {
    return fail(403, 'MATCH_NOT_OPEN', '오늘은 매칭 가능 날짜가 아닙니다.');
  }
  return null;
}

interface ReceiverBody {
  receiverId?: unknown;
  matchStatus?: unknown;
}

const HEART_NEXT: Partial<Record<CardStatus, CardStatus>> = {
  RECOMMENDED: 'HEART_SENT',
  HEART_RECEIVED: 'HEART_MATCHED',
};

// 서버 reject 규칙: 최종 확정 전에는 누구나 거절할 수 있다(내가 먼저 확정했어도 상대가 확정하기 전이면 가능)
const REJECTABLE: readonly CardStatus[] = ['RECOMMENDED', 'HEART_SENT', 'HEART_RECEIVED', 'HEART_MATCHED', 'CONFIRM_PENDING'];

// 최종 확정 건별 연락처 제공 동의 문맥(ConsentsResponse.ContactContext). 가짜 서버는 동의 기록 하나를 모든 확정 건이 나눠 쓴다.
export function mswContactContexts() {
  const mine = getMswFeatureConsent('CONTACT_PROVISION');
  return [...cards].flatMap(([partnerId, status], index) =>
    status === 'FINAL_CONFIRMED'
      ? [{
          pairRef: `00000000-0000-4000-8000-00000000000${index}`,
          revision: 0,
          semester: mswSemester,
          partnerId,
          partnerNickname: '가짜닉네임',
          myName: '김이룸',
          myPhone: '010-1111-2222',
          status: mine.status,
          decisionId: mine.decisionId,
          available: isMswContactAvailable(),
          canAgree: true,
        }]
      : [],
  );
}

export const roommateHandlers: HttpHandler[] = [
  http.get('*/api/matching/status', ({ request }) => {
    if (confirmedOnly) {
      const { withdrawn } = confirmedOnly;
      const list = FIXTURE.filter((card) => cards.get(card.userId) === 'FINAL_CONFIRMED' && !isMswBlocked(card.userId)).map((card) => ({
        userId: card.userId,
        name: withdrawn ? '탈퇴한 사용자' : '확정상대',
        withdrawn,
        matchStatus: 'FINAL_CONFIRMED',
        matchDate: withdrawn ? kstLocalDateTime(0) : null,
        preferredAnswers: [],
      }));
      if (list.length === 0) return fail(403, 'CERTIFICATION_REQUIRED', '기숙사 인증이 필요합니다.');
      return HttpResponse.json({ status: 200, code: 'OK', message: '매칭 카드 조회 성공', data: list, errors: null, size: list.length });
    }
    const blocked = guard(request);
    if (blocked) return blocked;
    const list = FIXTURE.map(toResponse);
    return HttpResponse.json({ status: 200, code: 'OK', message: '매칭 카드 조회 성공', data: list, errors: null, size: list.length });
  }),

  http.post('*/api/matching/match', ({ request }) => {
    const blocked = guard(request);
    if (blocked) return blocked;
    if (recommendedToday) return fail(409, 'MATCH_ALREADY_REROLLED_TODAY', '오늘은 이미 매칭 추천을 완료했습니다.');
    recommendedToday = true;
    return ok(null);
  }),

  http.patch('*/api/matching/requests', async ({ request }) => {
    const blocked = guard(request);
    if (blocked) return blocked;
    const body = (await request.json()) as ReceiverBody;
    if (typeof body.receiverId !== 'string' || (body.matchStatus !== 'HEART' && body.matchStatus !== 'REJECT')) {
      return fail(400, 'BAD_REQUEST', '잘못된 요청입니다. 요청은 HEART/REJECT만 가능합니다.');
    }
    const current = cards.get(body.receiverId);
    if (!current) return fail(404, 'MATCH_REQUEST_NOT_FOUND', '매칭 요청을 찾을 수 없습니다.');
    if (body.matchStatus === 'HEART') {
      const next = HEART_NEXT[current];
      if (!next) return fail(409, 'NOT_HEARTABLE_STATUS', '하트를 전달할 수 없는 상태입니다.');
      cards.set(body.receiverId, next);
      return ok(null);
    }
    if (!REJECTABLE.includes(current)) return fail(409, 'NOT_REJECTABLE_STATUS', '거절할 수 없는 상태입니다.');
    cards.set(body.receiverId, 'REJECTED_BY_ME');
    return ok(null);
  }),

  // 확정은 매칭 기간 밖에서도 된다(서버에 매칭 기간 검사 없음).
  http.patch('*/api/matching/requests/confirm', async ({ request }) => {
    const blocked = guard(request, false);
    if (blocked) return blocked;
    const body = (await request.json()) as ReceiverBody;
    if (typeof body.receiverId !== 'string') return fail(400, 'BAD_REQUEST', '잘못된 요청입니다.');
    const current = cards.get(body.receiverId);
    if (!current) return fail(404, 'MATCH_REQUEST_NOT_FOUND', '매칭 요청을 찾을 수 없습니다.');
    if (current !== 'HEART_MATCHED' && current !== 'CONFIRM_PENDING') {
      return fail(409, 'NOT_CONFIRMABLE_STATUS', '확정할 수 없는 상태입니다.');
    }
    // 가짜 서버: 한쪽 확정이면 대기, 이미 대기였으면 둘 다 확정으로 본다.
    cards.set(body.receiverId, current === 'HEART_MATCHED' ? 'CONFIRM_PENDING' : 'FINAL_CONFIRMED');
    return ok(null);
  }),

  http.get('*/api/matching/requests/:receiverId/contact', ({ request, params }) => {
    const blocked = guard(request, false);
    if (blocked) return blocked;
    const receiverId = String(params.receiverId);
    const current = cards.get(receiverId);
    if (!current) return fail(404, 'MATCH_REQUEST_NOT_FOUND', '매칭 요청을 찾을 수 없습니다.');
    if (current !== 'FINAL_CONFIRMED') {
      return fail(403, 'FORBIDDEN', '서로 최종 확정된 상대의 연락처만 조회할 수 있습니다.');
    }
    if (!isMswContactAvailable()) return fail(403, 'CONTACT_UNAVAILABLE', '연락처를 조회할 수 없습니다.');
    return ok({ partnerName: '가짜상대', partnerPhoneNumber: '010-0000-0000' });
  }),

  ...roommateSurveyHandlers,
];
