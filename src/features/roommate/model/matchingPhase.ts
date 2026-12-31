// 매칭 기간(설문 시작·매칭 시작·매칭 종료 시각)과 지금 한국 시각으로 매칭 탭 단계를 정한다.
// 서버 MatchingPeriod 규칙과 같다(시작 시각은 포함, 종료 시각은 제외):
// - 설문 제출: 설문 시작 시각 ~ 매칭 종료 시각 전
// - 설문 수정: 매칭 시작 시각 전까지
// - 매칭: 매칭 시작 시각 ~ 매칭 종료 시각 전
import { kstNowMinute } from './kstDate';

// 값은 모두 한국 시각 'YYYY-MM-DDTHH:mm'
export interface MatchingPeriod {
  surveyStartDate: string;
  matchStartDate: string;
  matchEndDate: string;
}

// beforeSurvey 설문 시작 전, survey 설문 기간(매칭 시작 전), matching 매칭 중, ended 매칭 종료
export type MatchingPhase = 'beforeSurvey' | 'survey' | 'matching' | 'ended';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
// 서버 형식 yyyy-MM-dd'T'HH:mm. 초가 붙어 와도 분까지만 쓴다.
const DATE_TIME = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?$/;

function nextDate(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// 서버 값 → 'YYYY-MM-DDTHH:mm'. 날짜만 오면(시각 지원 전 서버) 예전 뜻을 지킨다:
// 시작은 그날 00:00, 종료는 그날까지 포함이었으므로 다음 날 00:00.
function toMinute(value: unknown, isEnd: boolean): string | null {
  if (typeof value !== 'string') return null;
  if (DATE_ONLY.test(value)) return `${isEnd ? nextDate(value) : value}T00:00`;
  return DATE_TIME.exec(value)?.[1] ?? null;
}

// 서버 응답 → 기간. 셋 다 읽을 수 있고 설문 시작 ≤ 매칭 시작 < 매칭 종료일 때만 쓴다(아니면 null).
export function toMatchingPeriod(raw: unknown): MatchingPeriod | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { surveyStartDate, matchStartDate, matchEndDate } = raw as Record<string, unknown>;
  const survey = toMinute(surveyStartDate, false);
  const start = toMinute(matchStartDate, false);
  const end = toMinute(matchEndDate, true);
  if (!survey || !start || !end) return null;
  if (survey > start || start >= end) return null;
  return { surveyStartDate: survey, matchStartDate: start, matchEndDate: end };
}

// 'YYYY-MM-DDTHH:mm'끼리는 문자열 비교가 시각 비교와 같다.
export function matchingPhase(period: MatchingPeriod, now: Date): MatchingPhase {
  const current = kstNowMinute(now);
  if (current < period.surveyStartDate) return 'beforeSurvey';
  if (current < period.matchStartDate) return 'survey';
  if (current < period.matchEndDate) return 'matching';
  return 'ended';
}

// 첫 설문을 낼 수 있는지(매칭 중에도 낼 수 있다)
export function canSubmitSurvey(phase: MatchingPhase): boolean {
  return phase === 'survey' || phase === 'matching';
}

// 낸 설문을 고칠 수 있는지(매칭 시작 시각 전까지)
export function canEditSurvey(phase: MatchingPhase): boolean {
  return phase === 'beforeSurvey' || phase === 'survey';
}
