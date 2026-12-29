// 관리자 화면용 가짜 서버 데이터. 이름·전화번호·학번은 모두 지어낸 값이다(실제 개인정보 아님).
// 핸들러(handlers/admin.ts)가 이 값을 복사해 쓰고, 테스트마다 처음 값으로 되돌린다.
import { mswUserId } from './session';

// 가짜 서버의 현재 학기. 인증 사진 요청(handlers/verification.ts)과 같은 학기다.
export const MSW_ADMIN_CURRENT_SEMESTER = '2026-2';
// 사용자 수. 기본 페이지 크기(20)로 3쪽이 되게 한다.
export const MSW_ADMIN_USER_COUNT = 45;

export interface MswAdminUser {
  userId: string;
  email: string;
  nickname: string | null;
  realName: string;
  gender: string;
  profileImageUrl: string | null;
  role: 'USER' | 'ADMIN';
  status: 'ACTIVE' | 'BANNED' | 'WITHDRAWN';
  createdAt: string;
  phoneNumber: string;
  studentId: string;
  department: string;
  age: number;
  certificationStatus: string;
  surveyCompleted: boolean;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export const MSW_ADMIN_BANNED_USER_ID = 'msw-member-03';
export const MSW_ADMIN_WITHDRAWN_USER_ID = 'msw-member-04';

// 1번은 로그인한 관리자 자신(가장 먼저 가입), 2~45번은 일반 사용자. 번호가 클수록 최근 가입이다.
function createUser(n: number): MswAdminUser {
  const isAdmin = n === 1;
  const userId = isAdmin ? mswUserId : `msw-member-${pad(n)}`;
  return {
    userId,
    email: `member${pad(n)}@example.com`,
    nickname: n % 5 === 0 ? null : `닉네임${pad(n)}`,
    realName: isAdmin ? '관리자' : `테스트${pad(n)}`,
    gender: n % 2 === 0 ? 'MALE' : 'FEMALE',
    profileImageUrl: null,
    role: isAdmin ? 'ADMIN' : 'USER',
    status: userId === MSW_ADMIN_BANNED_USER_ID ? 'BANNED' : userId === MSW_ADMIN_WITHDRAWN_USER_ID ? 'WITHDRAWN' : 'ACTIVE',
    createdAt: `2026-11-${pad(Math.min(n, 28))}T09:${pad(n)}:00`,
    phoneNumber: `010-0000-00${pad(n)}`,
    studentId: `20260000${pad(n)}`,
    department: '컴퓨터과학부',
    age: 20 + (n % 5),
    certificationStatus: isAdmin ? 'NONE' : n % 3 === 0 ? 'APPROVED' : 'NONE',
    surveyCompleted: n % 2 === 0,
  };
}

export function createMswAdminUsers(): MswAdminUser[] {
  return Array.from({ length: MSW_ADMIN_USER_COUNT }, (_, i) => createUser(i + 1));
}

export interface MswAdminCertification {
  certificationId: string;
  version: number;
  userId: string;
  realName: string;
  nickname: string | null;
  semester: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
  adminComment: string | null;
  createdAt: string;
  reviewedAt: string | null;
  expiresAt: string | null;
  // 서버는 심사가 끝나면 사진을 지운다. 사진이 남아 있는지만 기억한다.
  hasImage: boolean;
}

// 화면·테스트에서 고르기 쉽게 역할별 ID를 이름으로 둔다.
export const MSW_ADMIN_CERTIFICATION_IDS = {
  pending: '00000000-0000-4000-8000-000000000001',
  // version이 0이 아닌 대기 건(재제출 등으로 버전이 올라간 경우)
  pendingResubmitted: '00000000-0000-4000-8000-000000000002',
  // 지난 학기 대기 건: 승인하면 409 CERTIFICATION_SEMESTER_MISMATCH
  pendingLastSemester: '00000000-0000-4000-8000-000000000003',
  approved: '00000000-0000-4000-8000-000000000004',
  rejected: '00000000-0000-4000-8000-000000000005',
  expired: '00000000-0000-4000-8000-000000000006',
} as const;

export function createMswAdminCertifications(): MswAdminCertification[] {
  const ids = MSW_ADMIN_CERTIFICATION_IDS;
  return [
    {
      certificationId: ids.pending,
      version: 0,
      userId: 'msw-member-10',
      realName: '테스트10',
      nickname: null,
      semester: MSW_ADMIN_CURRENT_SEMESTER,
      status: 'PENDING',
      adminComment: null,
      createdAt: '2026-12-20T10:00:00',
      reviewedAt: null,
      expiresAt: null,
      hasImage: true,
    },
    {
      certificationId: ids.pendingResubmitted,
      version: 3,
      userId: 'msw-member-11',
      realName: '테스트11',
      nickname: '닉네임11',
      semester: MSW_ADMIN_CURRENT_SEMESTER,
      status: 'PENDING',
      adminComment: null,
      createdAt: '2026-12-19T10:00:00',
      reviewedAt: null,
      expiresAt: null,
      hasImage: true,
    },
    {
      certificationId: ids.pendingLastSemester,
      version: 0,
      userId: 'msw-member-12',
      realName: '테스트12',
      nickname: '닉네임12',
      semester: '2026-1',
      status: 'PENDING',
      adminComment: null,
      createdAt: '2026-06-20T10:00:00',
      reviewedAt: null,
      expiresAt: null,
      hasImage: true,
    },
    {
      certificationId: ids.approved,
      version: 1,
      userId: 'msw-member-06',
      realName: '테스트06',
      nickname: '닉네임06',
      semester: MSW_ADMIN_CURRENT_SEMESTER,
      status: 'APPROVED',
      adminComment: null,
      createdAt: '2026-12-10T10:00:00',
      reviewedAt: '2026-12-11T10:00:00',
      expiresAt: '2026-12-31T23:59:59',
      hasImage: false,
    },
    {
      certificationId: ids.rejected,
      version: 1,
      userId: 'msw-member-07',
      realName: '테스트07',
      nickname: '닉네임07',
      semester: MSW_ADMIN_CURRENT_SEMESTER,
      status: 'REJECTED',
      adminComment: '사진에서 호실 번호가 보이지 않습니다.',
      createdAt: '2026-12-09T10:00:00',
      reviewedAt: '2026-12-10T10:00:00',
      expiresAt: null,
      hasImage: false,
    },
    {
      certificationId: ids.expired,
      version: 1,
      userId: 'msw-member-08',
      realName: '테스트08',
      nickname: '닉네임08',
      semester: '2026-1',
      status: 'EXPIRED',
      adminComment: null,
      createdAt: '2026-03-02T10:00:00',
      reviewedAt: '2026-03-03T10:00:00',
      expiresAt: '2026-06-30T23:59:59',
      hasImage: false,
    },
  ];
}

export const mswMonitoringSummary = {
  matching: { heartSent: 128, heartMatched: 42, confirmPending: 6, finalConfirmed: 18, closed: 9 },
  chat: { totalRooms: 64, openRooms: 51, closedRooms: 13, totalMessages: 2310, messagesToday: 87 },
  updatedAt: '2026-12-29T09:00:00',
};

export const mswMonitoringUsers = [
  {
    userId: 'msw-member-10',
    realName: '테스트10',
    nickname: null,
    heartSentCount: 5,
    heartReceivedCount: 3,
    heartMatchedCount: 2,
    finalConfirmed: false,
    openChatRoomCount: 2,
    closedChatRoomCount: 0,
  },
  {
    userId: 'msw-member-11',
    realName: '테스트11',
    nickname: '닉네임11',
    heartSentCount: 8,
    heartReceivedCount: 6,
    heartMatchedCount: 3,
    finalConfirmed: true,
    openChatRoomCount: 1,
    closedChatRoomCount: 2,
  },
];
