// 설문 화면 문구. v1.6 MY-02에 있는 문구는 그대로, 없는 문구(첫 제출·입력 안내 등)는 임시다.
export const SURVEY_COPY = {
  // v1.6
  editTitle: '설문 수정',
  editHint: '이전 답변이 선택되어 있어요. 바뀐 부분만 고쳐주세요.',
  next: '다음',
  editDone: '수정 완료',
  editedToast: '설문을 수정했어요. 추천이 업데이트돼요',

  // 임시
  firstTitle: '생활 패턴 설문',
  submit: '제출하기',
  submittedToast: '설문을 마쳤어요. 잘 맞는 룸메이트를 찾아 드릴게요',
  // 진행 막대 옆에 "3 / 12"가 있어 쪽 번호만 둔다(v1.6 sNum).
  stepLabel: (current: number) => `Q${current}`,
  smokingLabels: { 0: '비흡연', 1: '흡연' } as Record<number, string>,
  introducePlaceholder: '생활 습관, 바라는 룸메이트 모습 등을 자유롭게 적어 주세요.',
  importantHint: (max: number) => `최대 ${max}개까지 고를 수 있어요`,
  loadError: '설문을 불러오지 못했어요',
  retry: '다시 시도',
  close: '닫기',
  back: '이전',
} as const;
