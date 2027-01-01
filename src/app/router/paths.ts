// 계약 파일: 바꿀 때 상대의 리뷰가 필요하다. 기존 이름은 바꾸지 않고 필드만 추가한다.
// 화면 이동은 이 파일의 경로로만 한다.

// MY 약관 메뉴(MY-03)의 문서: 이용약관·개인정보 처리방침·운영정책(ADR 0010 결정 6).
// features/terms의 PublicPolicyKey와 같은 값이다(contracts.test.ts가 확인).
export type PolicyKey = 'tos' | 'privacy' | 'operation';

export const paths = {
  entry: '/',
  login: '/login',
  kakaoCallback: '/oauth/kakao/callback',
  // 신규 회원 가입(만 14세 확인·필수 약관). 소셜 로그인이 가입 필요라고 답했을 때만 연다. 아직 로그인 전이라 가드 밖이다.
  signup: '/signup',
  // 로그인 없이 외부 브라우저에서 바로 여는 공개 문서(앱 심사·스토어 등록용).
  // 계정 삭제 안내는 새 화면이 아니라 /privacy#delete-account(개인정보 처리방침 제5항 책갈피)다.
  termsOfService: '/terms',
  privacyPolicy: '/privacy',
  onboarding: {
    // 만 14세 확인 기록이 없는 기존 회원의 확인 화면
    age: '/onboarding/age',
    terms: '/onboarding/terms',
    intro: '/onboarding/intro',
    profile: '/onboarding/profile',
    nickname: '/onboarding/nickname',
    certification: '/onboarding/certification',
  },
  home: '/home',
  notifications: '/notifications',
  notices: '/notices',
  match: '/match',
  mateProfile: (mateId: string) => `/match/mates/${encodeURIComponent(mateId)}`,
  matchResult: (mateId: string) => `/match/mates/${encodeURIComponent(mateId)}/result`,
  mate: '/mate',
  matePost: (postId: string) => `/mate?post=${encodeURIComponent(postId)}`,
  mateCompose: '/mate?compose=1',
  chats: '/chats',
  chatRoom: (roomId: string) => `/chats/${encodeURIComponent(roomId)}`,
  my: '/my',
  survey: '/my/survey',
  policy: (policyKey: PolicyKey) => `/my/policies/${policyKey}`,
  notificationSettings: '/my/notifications',
  blockedUsers: '/my/blocks',
  // 관리자 화면(AD-01~10). 이름은 서버 관리자 API 경로에 맞춘다.
  // 사용자·인증·신고 상세는 목록 아래 중첩 화면이다(넓은 화면은 목록 옆 패널, 좁은 화면은 전체 화면).
  admin: {
    home: '/admin',
    users: '/admin/users',
    user: (userId: string) => `/admin/users/${encodeURIComponent(userId)}`,
    certifications: '/admin/certifications',
    certification: (certificationId: string) => `/admin/certifications/${encodeURIComponent(certificationId)}`,
    monitoring: '/admin/monitoring',
    reports: '/admin/reports',
    report: (reportId: string) => `/admin/reports/${encodeURIComponent(reportId)}`,
    matchingConfig: '/admin/matching-config',
    dormitorySchedules: '/admin/dormitory-schedules',
    faqs: '/admin/faqs',
    // 공지 알림 발송. 사용자 알림 목록(/notifications)과 헷갈리지 않게 이름을 다르게 둔다.
    announcement: '/admin/announcement',
  },
} as const;

// 라우트 등록용 패턴. `:이름` 자리에 실제 값이 들어온다.
// routes.tsx만 쓴다. 화면 이동에는 위 paths의 함수를 쓴다(패턴으로 이동하면 주소에 ':mateId'가 그대로 들어간다).
// 위 함수와 어긋나지 않는지는 paths.test.ts가 확인한다.
export const routePatterns = {
  mateProfile: '/match/mates/:mateId',
  matchResult: '/match/mates/:mateId/result',
  chatRoom: '/chats/:roomId',
  policy: '/my/policies/:policyKey',
  adminUser: '/admin/users/:userId',
  adminCertification: '/admin/certifications/:certificationId',
  adminReport: '/admin/reports/:reportId',
} as const;

// 하단 탭 4개의 루트. 뒤로가기 처리(앱 종료 확인)에 쓴다.
export const tabRoots = [paths.home, paths.match, paths.mate, paths.my] as const;
export type TabRoot = (typeof tabRoots)[number];
