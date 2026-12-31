// 화면 ID → 그 화면의 제목(heading) 이름 패턴. 라우트·가드 테스트가 "어느 화면이 열렸는지" 확인할 때 쓴다.
// 아직 자리표시자인 화면은 "ON-03 서비스 소개"처럼 ID로 시작하는 제목을 그린다.
// 실제로 만든 화면은 v1.6 제목으로 찾는다(제목 안의 줄바꿈 때문에 앞뒤를 고정하지 않는다).
const BUILT_SCREENS: Record<string, RegExp> = {
  'ON-01': /서울시립대 학생들의/,
  'ON-02': /약관에 동의해 주세요/,
  // 장마다 제목이 바뀌므로 숨은 화면 제목으로 찾는다.
  'ON-03': /^서비스 소개$/,
  'ON-04': /본인 정보를 알려주세요/,
  'ON-05': /합격 화면을 올려주세요/,
  'MY-01': /^MY$/,
  // 라우트 테스트는 이용약관(tos)으로 연다.
  'MY-03': /^서비스 이용약관$/,
  'ON-06': /이룸매이트에서 쓸 이름을 정해 주세요/,
};

export function screenHeading(screenId: string): RegExp {
  return BUILT_SCREENS[screenId] ?? new RegExp(`^${screenId} `);
}
