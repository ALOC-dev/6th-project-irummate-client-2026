// 추천 카드 이름 아래 태그. 서버 카드에 태그가 없어 흡연 여부와 상대가 고른 중요 항목 값으로 만든다.
// 예: ['비흡연', '취침 11시~12시', '코골이 없음']. 짧은 항목 이름은 임시다.
import { answerLabel } from '../config/surveyQuestions';
import type { MatchCard, SurveyAnswerField } from './matchCard';

const TAG_NAMES: Record<SurveyAnswerField, string> = {
  BEDTIME: '취침',
  SNORING: '코골이',
  SLEEP_TALKING: '잠꼬대',
  ORGANIZING_STYLE: '정리정돈',
  SHOWER_FREQUENCY: '샤워',
  EATING_IN_ROOM: '방 안 취식',
  TEMPERATURE_PREFERENCE: '실내 온도',
  SPEAKER_STYLE: '음악·영상',
  CALL_IN_ROOM: '방 안 통화',
};

const SMOKING_TAGS: Record<number, string> = { 0: '비흡연', 1: '흡연' };

export function cardTags(card: Pick<MatchCard, 'smokingStatus' | 'preferredAnswers'>): string[] {
  const tags: string[] = [];
  const smoking = card.smokingStatus === null ? undefined : SMOKING_TAGS[card.smokingStatus];
  if (smoking) tags.push(smoking);
  for (const { field, value } of card.preferredAnswers) {
    const label = answerLabel(field, value);
    if (label) tags.push(`${TAG_NAMES[field]} ${label}`);
  }
  return tags;
}
