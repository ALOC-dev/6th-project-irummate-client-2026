// 매칭 기간(설문 시작일·매칭 시작일·매칭 종료일)과 오늘 한국 날짜로 매칭 탭 단계를 정한다.
// 서버 MatchingPeriod 규칙과 같다:
// - 설문 제출: 설문 시작일 ~ 매칭 종료일
// - 설문 수정: 매칭 시작일 전까지
// - 매칭: 매칭 시작일 ~ 매칭 종료일
import { kstToday } from './kstDate';

export interface MatchingPeriod {
  surveyStartDate: string;
  matchStartDate: string;
  matchEndDate: string;
}

// beforeSurvey 설문 시작 전, survey 설문 기간(매칭 시작 전), matching 매칭 중, ended 매칭 종료
export type MatchingPhase = 'beforeSurvey' | 'survey' | 'matching' | 'ended';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

// 서버 응답 → 기간. 날짜 셋이 모두 'YYYY-MM-DD'이고 순서가 맞을 때만 쓴다(아니면 null).
export function toMatchingPeriod(raw: unknown): MatchingPeriod | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { surveyStartDate, matchStartDate, matchEndDate } = raw as Record<string, unknown>;
  const dates = [surveyStartDate, matchStartDate, matchEndDate];
  if (!dates.every((date): date is string => typeof date === 'string' && DATE_ONLY.test(date))) return null;
  const [survey, start, end] = dates as [string, string, string];
  if (survey > start || start > end) return null;
  return { surveyStartDate: survey, matchStartDate: start, matchEndDate: end };
}

// 'YYYY-MM-DD'끼리는 문자열 비교가 날짜 비교와 같다.
export function matchingPhase(period: MatchingPeriod, now: Date): MatchingPhase {
  const today = kstToday(now);
  if (today < period.surveyStartDate) return 'beforeSurvey';
  if (today < period.matchStartDate) return 'survey';
  if (today <= period.matchEndDate) return 'matching';
  return 'ended';
}

// 첫 설문을 낼 수 있는지(매칭 중에도 낼 수 있다)
export function canSubmitSurvey(phase: MatchingPhase): boolean {
  return phase === 'survey' || phase === 'matching';
}

// 낸 설문을 고칠 수 있는지(매칭 시작일 전까지)
export function canEditSurvey(phase: MatchingPhase): boolean {
  return phase === 'beforeSurvey' || phase === 'survey';
}
