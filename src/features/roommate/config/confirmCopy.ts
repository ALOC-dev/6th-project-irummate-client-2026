// 매칭 채팅방 최종 확정 패널 문구. v1.6에 없는 화면이라 모두 임시: 정해지면 바꾼다.
export const CONFIRM_COPY = {
  confirmTitle: '룸메이트로 확정할까요?',
  partnerConfirmedTitle: (name: string) => `${name}님이 먼저 룸메이트로 확정했어요`,
  confirmDescription: '둘 다 확정하고 각자 동의하면 연락처를 교환할 수 있어요',
  confirmButton: '확정하기',
  waitingTitle: '상대의 확정을 기다리고 있어요',
  waitingDescription: (name: string) => `${name}님도 확정하면 룸메이트로 확정돼요`,
  confirmedTitle: '룸메이트로 확정됐어요',
  confirmedDescription: '각자 동의하면 서로의 연락처를 볼 수 있어요',
  contactButton: '연락처 보기',

  sheetTitle: (name: string) => `${name}님을 룸메이트로 확정할까요?`,
  sheetBody: '상대도 확정하면 룸메이트가 확정돼요. 연락처는 확정한 뒤 두 사람이 각자 동의해야 볼 수 있어요. 둘 다 확정한 뒤에는 거절할 수 없어요.',
  sheetConfirm: '확정하기',
  cancel: '취소',
  confirmFailed: '확정하지 못했어요. 잠시 후 다시 시도해 주세요.',
  staleConfirm: '매칭 상태가 바뀌었어요. 다시 확인해 주세요.',

  contactTitle: '룸메이트 연락처',
  contactName: '이름',
  contactPhone: '전화번호',
  contactLoading: '연락처를 불러오는 중이에요',
  contactFailed: '연락처를 불러오지 못했어요',
  retry: '다시 시도',
  close: '닫기',
  // 이름이 없을 때(채팅방 정보에 상대 이름이 없음)
  partnerFallback: '상대',
} as const;
