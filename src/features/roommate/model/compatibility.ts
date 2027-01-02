// 궁합 표시 계산: 점수·라벨과 "중요 항목 일치 2/3".
import { GOOD_MATCH_SCORE, PERFECT_MATCH_SCORE } from '../config/matching';
import type { PreferredAnswer, SurveyAnswerField } from './matchCard';

export type ScoreLabel = '찰떡궁합' | '잘 맞아요' | '궁금해요';

// 서버 점수는 가산·감산으로 0~100을 넘을 수 있어 화면에서는 0~100 정수로 자른다. 없으면 null.
export function displayScore(matchPercentage: number | null): number | null {
  if (matchPercentage === null || !Number.isFinite(matchPercentage)) return null;
  return Math.min(100, Math.max(0, Math.round(matchPercentage)));
}

export function scoreLabel(score: number): ScoreLabel {
  if (score >= PERFECT_MATCH_SCORE) return '찰떡궁합';
  return score >= GOOD_MATCH_SCORE ? '잘 맞아요' : '궁금해요';
}

export interface ImportantItem {
  field: SurveyAnswerField;
  theirs: number;
  // 내 설문 값. 설문이 없거나 항목이 비었으면 null(일치 아님)
  mine: number | null;
  same: boolean;
}

export interface ImportantMatch {
  matched: number;
  total: number;
  items: ImportantItem[];
}

// 상대가 고른 중요 항목(1~3개)마다 내 설문 값과 정확히 같으면 일치다(눈금형 문항도 같아야 일치).
export function importantMatch(
  preferred: readonly PreferredAnswer[],
  myAnswers: Partial<Record<SurveyAnswerField, number>>,
): ImportantMatch {
  const items = preferred.map(({ field, value }) => {
    const mine = myAnswers[field] ?? null;
    return { field, theirs: value, mine, same: mine === value };
  });
  return { matched: items.filter((item) => item.same).length, total: items.length, items };
}
