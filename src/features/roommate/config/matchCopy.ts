// 매칭 탭 문구. v1.6에 있는 문구는 그대로, v1.6에 없는 화면(설문 안내·종료·막힘·추천 받기)은 임시 문구다.
// 문구를 바꿀 때는 이 파일만 고친다.

export const MATCH_COPY = {
  // v1.6
  deadlinePrefix: '룸메이트 신청',
  todayArrived: (monthDay: string) => `${monthDay} 추천 카드가 도착했어요!`,
  todayTitle: '오늘의 추천',
  nextRecommendation: '내일 자정에 새로운 3명을 추천해 드려요',
  revealHint: '눌러서 확인하기',
  compatibility: '생활 궁합',
  allTitle: '모든 추천',
  filters: { all: '전체', likedMe: '나를 좋아함', likedByMe: '내가 좋아함' },
  emptyLikedMe: '아직 나를 좋아한 사람이 없어요',
  emptyLikedByMe: '아직 좋아요를 보낸 사람이 없어요',

  // 임시: 오늘의 추천 받기(카드 자리)
  requestTitle: '오늘의 추천을 받아 보세요',
  requestDescription: '버튼을 누르면 생활 궁합이 잘 맞는 3명을 추천해 드려요.',
  requestButton: '오늘의 추천 받기',
  requestNoCandidate: '지금은 추천할 사람이 없어요. 잠시 후 다시 시도해 주세요.',
  emptyAll: '아직 확인한 추천이 없어요',

  // 임시: 매칭 시작 전(설문 기간·설문 시작 전)
  beforeStartTitle: (startMonthDay: string | null) =>
    startMonthDay ? `매칭은 ${startMonthDay}에 시작해요` : '매칭 시작 전이에요',
  beforeStartDescription: '생활 패턴 설문을 먼저 해 두면 시작하자마자 추천을 받을 수 있어요.',
  beforeStartDoneDescription: '설문을 마쳤어요. 매칭이 시작되면 추천 카드를 보내 드릴게요.',
  surveyNotOpenDescription: (surveyMonthDay: string | null) =>
    surveyMonthDay ? `생활 패턴 설문은 ${surveyMonthDay}부터 할 수 있어요.` : '생활 패턴 설문은 곧 열려요.',
  surveyStart: '설문 시작',
  surveyEdit: '설문 수정',

  // 임시: 매칭 중인데 설문이 없음
  surveyRequiredTitle: '생활 패턴 설문이 필요해요',
  surveyRequiredDescription: '설문을 마치면 나와 잘 맞는 룸메이트를 추천해 드려요.',

  // 임시: 매칭 종료·기간 아님·오류
  endedTitle: '이번 매칭이 끝났어요',
  endedDescription: '다음 매칭이 열리면 알려 드릴게요.',
  notOpenTitle: '매칭 기간이 아니에요',
  notOpenDescription: '매칭 기간이 되면 추천 카드를 받을 수 있어요.',
  errorTitle: '추천을 불러오지 못했어요',
  networkDescription: '네트워크 연결을 확인해 주세요.',
  errorDescription: '잠시 후 다시 시도해 주세요.',
  retry: '다시 시도',

  // 임시: 이름과 확정 상태만 남은 상대
  confirmed: '룸메이트 확정',
} as const;
