// 메이트 프로필(MC-02) 문구. v1.6에 있는 문구는 그대로, 없는 문구는 임시다.
export const PROFILE_COPY = {
  // v1.6
  back: '뒤로',
  likedMe: '나를 좋아함',
  likedByMe: '내가 좋아함',
  tabs: { life: '생활 패턴', intro: '소개' },
  me: '나',
  exclude: '매칭 제외',
  like: '좋아요',
  likeAndMatch: '좋아요 보내고 매칭하기',
  excludeTitle: '매칭에서 제외할까요?',
  excludeBody: (name: string) => `${name}님이 오늘의 추천·모든 추천·나를 좋아함 목록에서 사라져요. 제외한 뒤에는 되돌릴 수 없어요.`,
  excludeConfirm: '제외하기',
  cancel: '취소',
  excludedToast: (name: string) => `${name}님을 매칭에서 제외했어요`,

  // 임시: 내 이름이 없어(닉네임 기능 전) "이룸님과의" 대신 쓴다.
  compatibilityTitle: '나와의 생활 궁합',
  // 임시: 좋아요 취소 API가 없어 보낸 뒤에는 꺼진 버튼
  likeSent: '좋아요 보냄',
  // 임시: 매칭 성사 뒤 거절하기
  decline: '거절하기',
  declineTitle: (name: string) => `${name}님과의 매칭을 거절할까요?`,
  declineBody: '채팅방이 닫히고 되돌릴 수 없어요.',
  declineConfirm: '거절하기',
  declinedToast: (name: string) => `${name}님과의 매칭을 거절했어요`,
  // 임시: 빈 내용·오류
  noImportant: '상대가 고른 중요 항목이 없어요',
  noIntro: '아직 자기소개가 없어요',
  notFoundTitle: '찾을 수 없는 상대예요',
  notFoundDescription: '추천 목록에서 다시 확인해 주세요.',
  goMatch: '매칭으로 가기',
  // 임시: 상세 정보 없이 확정 관계만 남은 상대
  confirmed: '룸메이트 확정',
  confirmedOnly: '룸메이트로 확정한 상대예요. 지금은 프로필과 설문 답변을 볼 수 없어요.',
  confirmedWithdrawn: '룸메이트로 확정했던 상대가 탈퇴했어요.',
  staleReaction: '상대의 상태가 바뀌었어요. 다시 확인해 주세요.',
  reactionFailed: '요청을 보내지 못했어요. 잠시 후 다시 시도해 주세요.',
} as const;
