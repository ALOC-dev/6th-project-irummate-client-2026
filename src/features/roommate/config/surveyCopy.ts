// 설문 화면 문구. v1.6 MY-02에 있는 문구는 그대로, 없는 문구(첫 제출·입력 안내 등)는 임시다.
export const SURVEY_COPY = {
  // v1.6
  editHint: '이전 답변이 선택되어 있어요. 바뀐 부분만 고쳐주세요.',
  next: '다음',
  editDone: '수정 완료',
  editedToast: '설문을 수정했어요. 추천이 업데이트돼요',

  // 임시
  submit: '제출하기',
  submittedToast: '설문을 마쳤어요. 잘 맞는 룸메이트를 찾아 드릴게요',
  // 진행 막대 옆에 "3 / 12"가 있어 쪽 번호만 둔다(v1.6 sNum).
  stepLabel: (current: number) => `Q${current}`,
  introduceOptional: '자기소개는 선택이에요. 쓰지 않아도 다음으로 넘어갈 수 있어요.',
  introducePlaceholder: '생활 습관, 바라는 룸메이트 모습 등을 자유롭게 적어 주세요.',
  importantHint: (max: number) => `최대 ${max}개까지 고를 수 있어요`,
  loadError: '설문을 불러오지 못했어요',
  saveError: '설문을 저장하지 못했어요. 잠시 후 다시 시도해 주세요',
  retry: '다시 시도',
  close: '닫기',
  back: '이전',

  // 임시: MY 개인정보 동의 관리의 설문 답변 삭제
  deleteTitle: '설문 답변 삭제',
  deleteDescription: '동의는 그대로 두고 저장된 답변만 지워요.',
  deleteButton: { INTRODUCTION: '자기소개만 삭제', ALL: '설문 전체 삭제' },
  deleteNotice: {
    INTRODUCTION: '작성한 자기소개만 삭제돼요. 다른 설문 답변과 매칭 상태는 그대로예요.',
    ALL: '자기소개를 포함한 내 설문과 일치율이 삭제되고, 추천과 확정 전 매칭이 종료돼요. 되돌릴 수 없어요.',
  },
  deleteCancel: '취소',
  deleteConfirm: '삭제하기',
  deleteFailed: '삭제하지 못했어요. 잠시 후 다시 시도해 주세요',
} as const;
