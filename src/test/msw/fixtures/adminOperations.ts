// 관리자 운영 화면(신고·생활관 일정 검토·FAQ)용 가짜 서버 데이터. 이름·내용은 모두 지어낸 값이다.
// 핸들러(handlers/adminOperations.ts)가 이 값을 복사해 쓰고, 테스트마다 처음 값으로 되돌린다.
import { MSW_ADMIN_WITHDRAWN_USER_ID } from './admin';
import { mockRecruitmentId } from './recruitmentId';

// 관리자가 숨기려 할 때 "없는 모집글"(404)로 답하는 ID
export const MSW_ADMIN_MISSING_RECRUITMENT_ID = mockRecruitmentId(999_999);

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export interface MswAdminReport {
  reportId: string;
  reporterId: string;
  reporterNickname: string | null;
  reportedId: string;
  reportedNickname: string | null;
  sourceType: string;
  sourceId: string | null;
  reason: string;
  createdAt: string;
  reporterWithdrawn: boolean;
  reportedWithdrawn: boolean;
  status: 'PENDING' | 'REVIEWED' | 'ACTION_TAKEN' | 'DISMISSED';
  reviewedAt: string | null;
  adminNote: string | null;
}

// 신고 수. 기본 페이지 크기(20)로 2쪽이 되게 한다.
export const MSW_ADMIN_REPORT_COUNT = 24;
// 신고 기능(features/report)이 보내는 신고한 곳 값
const SOURCE_TYPES = ['RECRUITMENT', 'MATCHING_PROFILE', 'CHAT_MESSAGE'] as const;
const STATUSES: MswAdminReport['status'][] = ['PENDING', 'PENDING', 'REVIEWED', 'ACTION_TAKEN', 'DISMISSED'];

// 탈퇴한 사용자를 신고한 건. 대상이 탈퇴로 표시된다.
export const MSW_ADMIN_REPORT_ON_WITHDRAWN_ID = 'msw-report-07';

// 번호가 클수록 최근 신고다. 신고자·대상은 관리자 사용자 목록(fixtures/admin.ts)의 사용자다.
function createReport(n: number): MswAdminReport {
  const reportId = `msw-report-${pad(n)}`;
  const onWithdrawn = reportId === MSW_ADMIN_REPORT_ON_WITHDRAWN_ID;
  const reportedNumber = onWithdrawn ? 4 : 10 + (n % 8);
  const reporterNumber = 20 + (n % 10);
  const status = STATUSES[n % STATUSES.length]!;
  const reviewed = status !== 'PENDING';
  const sourceType = SOURCE_TYPES[n % SOURCE_TYPES.length]!;
  return {
    reportId,
    reporterId: `msw-member-${pad(reporterNumber)}`,
    reporterNickname: `닉네임${pad(reporterNumber)}`,
    reportedId: onWithdrawn ? MSW_ADMIN_WITHDRAWN_USER_ID : `msw-member-${pad(reportedNumber)}`,
    reportedNickname: onWithdrawn ? null : `닉네임${pad(reportedNumber)}`,
    sourceType,
    // 모집글 신고는 모집글 공개 ID(UUID)다. 관리자가 신고 상세에서 그 글을 숨길 때 그대로 쓴다.
    sourceId: sourceType === 'RECRUITMENT' ? mockRecruitmentId(n) : `msw-source-${pad(n)}`,
    reason: `신고 사유 ${n}: 불쾌한 표현이 있어요.`,
    createdAt: `2026-12-${pad(Math.min(n, 28))}T10:${pad(n)}:00`,
    reporterWithdrawn: false,
    reportedWithdrawn: onWithdrawn,
    status,
    reviewedAt: reviewed ? `2026-12-${pad(Math.min(n, 28))}T18:00:00` : null,
    adminNote: reviewed ? '확인함' : null,
  };
}

export function createMswAdminReports(): MswAdminReport[] {
  return Array.from({ length: MSW_ADMIN_REPORT_COUNT }, (_, i) => createReport(i + 1));
}

// 공지에서 자동 추출했지만 사람이 확인해야 하는 일정 묶음(서버 ReviewItem)
// schedules 항목은 서버 CalendarExtractionOutput.Candidate 모양(날짜·시각을 따로 둔다)
export interface MswScheduleReview {
  id: number;
  noticeId: number;
  bodyVersion: number;
  noticeTitle: string;
  noticeUrl: string;
  schedules: Array<Record<string, unknown>>;
  reason: string;
}

export function createMswScheduleReviews(): MswScheduleReview[] {
  return [
    {
      id: 11,
      noticeId: 301,
      bodyVersion: 2,
      noticeTitle: '2027학년도 1학기 생활관 입사 안내(수정)',
      noticeUrl: 'https://dormitory.example.test/notices/301',
      schedules: [
        {
          title: '1학기 입사일',
          category: 'MOVE_IN',
          audience: '1학기 입사생',
          startDate: '2027-02-27',
          startTime: '09:00',
          endDate: null,
          endTime: null,
          evidence: '입사일: 2027. 2. 27.(토) 09:00부터',
          reviewReason: '기존 일정과 중복되는지 확인해주세요.',
        },
      ],
      reason: 'NOTICE_CHANGED',
    },
    {
      id: 12,
      noticeId: 302,
      bodyVersion: 1,
      noticeTitle: '동계 방학 중 생활관 운영 안내',
      noticeUrl: 'https://dormitory.example.test/notices/302',
      schedules: [
        {
          title: '동계 잔류 기간',
          category: 'OTHER',
          audience: null,
          startDate: '2026-12-22',
          startTime: null,
          endDate: '2027-02-20',
          endTime: null,
          evidence: '',
          reviewReason: '공지 근거 또는 일정 정보를 확인해주세요.',
        },
      ],
      reason: 'AMBIGUOUS_EVENT',
    },
  ];
}

export interface MswAdminFaq {
  id: number;
  sourceKey: string;
  category: 'PAYMENT' | 'FACILITY' | 'ADMISSION' | 'RULE' | 'ROOMMATE';
  question: string;
  answer: string;
  active: boolean;
}

export function createMswAdminFaqs(): MswAdminFaq[] {
  return [
    { id: 1, sourceKey: 'payment.fee-deadline', category: 'PAYMENT', question: '생활관비는 언제까지 내나요?', answer: '학기별 납부 공지의 기한까지 가상계좌로 냅니다.', active: true },
    { id: 2, sourceKey: 'facility.laundry', category: 'FACILITY', question: '세탁실은 몇 시까지 쓸 수 있나요?', answer: '세탁실은 24시간 쓸 수 있어요.', active: true },
    { id: 3, sourceKey: 'rule.curfew', category: 'RULE', question: '통금 시간이 있나요?', answer: '예전 안내입니다.', active: false },
  ];
}

// 기본 FAQ 넣기(seed)가 넣는 개수. FAQ가 하나도 없을 때만 넣는다.
export const MSW_ADMIN_FAQ_SEED_COUNT = 5;
