// roommate 쿼리 키. 추천 목록은 키 하나로 두고, 화면별 가공(오늘·모든 추천·프로필)은 조회 결과를 바꿔 쓴다.
export const roommateQueryKeys = {
  all: ['roommate'] as const,
  recommendations: () => [...roommateQueryKeys.all, 'recommendations'] as const,
  // grant: 확정 건·공개 세대·내 동의 번호. 상대가 같아도 동의가 바뀌면 이전 연락처를 다시 쓰지 않는다.
  confirmedContact: (partnerId: string, grant = '') => [...roommateQueryKeys.confirmedContacts(partnerId), grant] as const,
  confirmedContacts: (partnerId: string) => [...roommateQueryKeys.all, 'confirmedContact', partnerId] as const,
  mySurvey: () => [...roommateQueryKeys.all, 'mySurvey'] as const,
  matchingPeriod: () => [...roommateQueryKeys.all, 'matchingPeriod'] as const,
};
