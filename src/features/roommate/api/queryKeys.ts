// roommate 쿼리 키. 추천 목록은 키 하나로 두고, 화면별 가공(오늘·모든 추천·프로필)은 조회 결과를 바꿔 쓴다.
export const roommateQueryKeys = {
  all: ['roommate'] as const,
  recommendations: () => [...roommateQueryKeys.all, 'recommendations'] as const,
  confirmedContact: (partnerId: string) => [...roommateQueryKeys.all, 'confirmedContact', partnerId] as const,
  mySurvey: () => [...roommateQueryKeys.all, 'mySurvey'] as const,
  matchingPeriod: () => [...roommateQueryKeys.all, 'matchingPeriod'] as const,
};
