// 생활 패턴 설문 문항. 쪽 순서와 화면 문구는 이 파일만 고친다.
// 쪽 구성: 생활 답변 9쪽(한 쪽에 하나) → 흡연 → 자기소개 → 중요 항목.
// 선택지 값은 서버 SurveyAnswers 범위와 같아야 한다(surveyQuestions.test가 확인).
// 선택지 문구는 1학기 설문을 따르고, 1학기에 양 끝·가운데만 있던 5단계 문항의 2·4번 문구는 임시다.
import type { SurveyAnswerField } from '../model/matchCard';

export interface SurveyOption {
  value: number;
  label: string;
}

export type SurveyStep =
  | { kind: 'answer'; field: SurveyAnswerField; question: string; options: readonly SurveyOption[] }
  | { kind: 'smoking'; question: string; options: readonly SurveyOption[] }
  | { kind: 'introduce'; question: string; maxLength: number }
  | { kind: 'important'; question: string; min: number; max: number };

// 서버 introduce 최대 길이(@Size max 500)
export const INTRODUCE_MAX_LENGTH = 500;
// 서버 visibleProfileFields 개수(@Size 1~3)
export const IMPORTANT_MIN = 1;
export const IMPORTANT_MAX = 3;

// 항목 짧은 이름: 중요 항목 선택지, 카드의 중요 항목 표시에 쓴다.
export const SURVEY_FIELD_LABELS: Record<SurveyAnswerField, string> = {
  BEDTIME: '취침 시간대',
  SNORING: '코골이',
  SLEEP_TALKING: '잠꼬대',
  ORGANIZING_STYLE: '정리정돈',
  SHOWER_FREQUENCY: '샤워 빈도',
  EATING_IN_ROOM: '방 안 취식',
  TEMPERATURE_PREFERENCE: '실내 온도',
  SPEAKER_STYLE: '음악·영상 감상 방식',
  CALL_IN_ROOM: '방 안 통화',
};

const scale = (labels: readonly string[]): SurveyOption[] => labels.map((label, index) => ({ value: index + 1, label }));

export const SURVEY_STEPS: readonly SurveyStep[] = [
  {
    kind: 'answer',
    field: 'BEDTIME',
    question: '보통 몇 시쯤 잠들어요?',
    options: scale(['10시 이전', '10시~11시', '11시~12시', '12시~1시', '새벽 1시 이후']),
  },
  {
    kind: 'answer',
    field: 'SNORING',
    question: '코골이가 있나요?',
    options: scale(['없음', '거의 없음', '보통', '조금 있음', '심함']),
  },
  {
    kind: 'answer',
    field: 'SLEEP_TALKING',
    question: '잠꼬대를 하나요?',
    options: scale(['없음', '거의 없음', '보통', '조금 있음', '심함']),
  },
  {
    kind: 'answer',
    field: 'ORGANIZING_STYLE',
    question: '방을 얼마나 정돈하는 편이에요?',
    options: scale(['매우 깔끔', '깔끔한 편', '보통', '조금 어질러도 괜찮음', '어질러도 괜찮음']),
  },
  {
    kind: 'answer',
    field: 'SHOWER_FREQUENCY',
    question: '샤워는 얼마나 자주 해요?',
    options: scale(['하루 2회 이상', '하루 1회', '이틀에 1회', '주 몇 회']),
  },
  {
    kind: 'answer',
    field: 'EATING_IN_ROOM',
    question: '방 안에서 음식을 먹나요?',
    options: scale(['자주', '가끔', '안 함']),
  },
  {
    kind: 'answer',
    field: 'TEMPERATURE_PREFERENCE',
    question: '실내 온도는 어떤 게 좋아요?',
    options: scale(['시원하게', '적당히', '따뜻하게']),
  },
  {
    kind: 'answer',
    field: 'SPEAKER_STYLE',
    question: '음악·영상은 어떻게 들어요?',
    options: scale(['이어폰', '스피커', '둘 다']),
  },
  {
    kind: 'answer',
    field: 'CALL_IN_ROOM',
    question: '방 안에서 통화는 어떻게 해요?',
    options: scale(['자유롭게', '이어폰으로', '나가서']),
  },
  {
    kind: 'smoking',
    question: '흡연하나요?',
    options: [
      { value: 0, label: '비흡연' },
      { value: 1, label: '흡연' },
    ],
  },
  { kind: 'introduce', question: '나를 소개해 주세요', maxLength: INTRODUCE_MAX_LENGTH },
  {
    kind: 'important',
    question: '룸메이트를 고를 때 중요하게 보는 항목을 골라 주세요',
    min: IMPORTANT_MIN,
    max: IMPORTANT_MAX,
  },
];

// 항목 값 → 선택지 문구(카드의 중요 항목 표시용). 모르는 값이면 null.
export function answerLabel(field: SurveyAnswerField, value: number): string | null {
  for (const step of SURVEY_STEPS) {
    if (step.kind === 'answer' && step.field === field) {
      return step.options.find((option) => option.value === value)?.label ?? null;
    }
  }
  return null;
}
