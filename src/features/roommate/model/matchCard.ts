// 서버 매칭 카드(MatchingResponseDto) → 화면에서 쓰는 카드.
// 서버 목록 API는 응답 타입이 OpenAPI에 없어(GlobalApiResponse<?>) 서버 DTO를 보고 직접 읽는다.
// 모르는 값·빠진 값은 null로 두고, 상대 ID가 없는 카드는 버린다(좋아요·제외를 보낼 수 없어서).
import type { components } from '@shared/api/generated/schema';

import { MATE_NAME_PLACEHOLDER } from '../config/matching';

// 설문 항목 이름(서버 SurveyAnswerField). 생성 타입의 목록과 같아야 한다(타입 검사가 확인).
export type SurveyAnswerField = components['schemas']['UserPreferencesRequestDto']['visibleProfileFields'][number];

export const SURVEY_ANSWER_FIELDS = [
  'BEDTIME',
  'SNORING',
  'SLEEP_TALKING',
  'ORGANIZING_STYLE',
  'TEMPERATURE_PREFERENCE',
  'SHOWER_FREQUENCY',
  'SPEAKER_STYLE',
  'CALL_IN_ROOM',
  'EATING_IN_ROOM',
] as const satisfies readonly SurveyAnswerField[];

export interface PreferredAnswer {
  field: SurveyAnswerField;
  value: number;
}

export interface MatchCard {
  // 상대 ID(서버가 암호화한 문자열). 좋아요·제외·확정·연락처 요청에 그대로 쓴다.
  userId: string;
  // 화면에 보일 이름(서버 name = 닉네임, 탈퇴했으면 "탈퇴한 사용자"). 없으면 대체 문구다.
  displayName: string;
  withdrawn: boolean;
  gender: string | null;
  age: number | null;
  introduce: string;
  imageUrl: string | null;
  // "학과 · OO학번"처럼 서버가 만든 글자
  department: string | null;
  // 서버 점수 그대로(0~100 밖일 수 있음). 보일 때 compatibility에서 자른다.
  matchPercentage: number | null;
  // 서버 MatchCardStatus. 모르는 값도 그대로 두고 reactionState가 처리한다.
  matchStatus: string;
  // 추천받은 시각(서버 LocalDateTime, 한국 시간)
  matchDate: string | null;
  // 0 비흡연, 1 흡연
  smokingStatus: number | null;
  // 상대가 고른 중요 항목(1~3개)과 그 답
  preferredAnswers: PreferredAnswer[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function isSurveyAnswerField(value: unknown): value is SurveyAnswerField {
  return (SURVEY_ANSWER_FIELDS as readonly unknown[]).includes(value);
}

function toPreferredAnswers(value: unknown): PreferredAnswer[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item) || !isSurveyAnswerField(item.field)) return [];
    const answer = finiteNumber(item.value);
    return answer === null ? [] : [{ field: item.field, value: answer }];
  });
}

export function toMatchCard(raw: unknown): MatchCard | null {
  if (!isRecord(raw)) return null;
  const userId = text(raw.userId);
  if (!userId) return null;
  return {
    userId,
    displayName: text(raw.name) ?? MATE_NAME_PLACEHOLDER,
    withdrawn: raw.withdrawn === true,
    gender: text(raw.gender),
    age: finiteNumber(raw.age),
    introduce: typeof raw.introduce === 'string' ? raw.introduce : '',
    imageUrl: text(raw.imageUrl),
    department: text(raw.department),
    matchPercentage: finiteNumber(raw.matchPercentage),
    matchStatus: typeof raw.matchStatus === 'string' ? raw.matchStatus : '',
    matchDate: text(raw.matchDate),
    smokingStatus: finiteNumber(raw.smokingStatus),
    preferredAnswers: toPreferredAnswers(raw.preferredAnswers),
  };
}

// 확정 관계만 남은 카드인지. 어느 한쪽의 인증·설문·동의가 끝났거나 상대가 탈퇴하면 서버가 이름과 확정 상태만 준다.
// 이때는 기본 아바타·0점·빈 비교표를 채우지 않고 이름과 확정 상태만 보인다(이슈 #155).
export function isConfirmedOnly(card: MatchCard): boolean {
  return card.matchStatus === 'FINAL_CONFIRMED' && (card.withdrawn || (card.matchPercentage === null && card.department === null));
}

export function toMatchCards(raw: readonly unknown[]): MatchCard[] {
  return raw.flatMap((item) => {
    const card = toMatchCard(item);
    return card ? [card] : [];
  });
}
