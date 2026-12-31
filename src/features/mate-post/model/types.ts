export const mateCategories = ['ALL', 'MEAL', 'HOBBY', 'GROUP_BUY', 'OTHER'] as const;
export type MateCategoryFilter = (typeof mateCategories)[number];
export type MateCategory = Exclude<MateCategoryFilter, 'ALL'>;

export const mateCategoryLabels: Record<MateCategoryFilter, string> = {
  ALL: '전체',
  MEAL: '밥',
  HOBBY: '취미',
  GROUP_BUY: '공동구매',
  OTHER: '기타',
};

export type MateSort = 'new' | 'closing';
export type MateParticipation = 'MINE' | 'JOINED' | 'NONE';
export type MateRecruitmentStatus = 'OPEN' | 'CLOSED' | 'CANCELLED' | 'COMPLETED';

export interface RecruitmentSummary {
  /** 서버가 공개하는 모집 글 ID(UUID 글자). 숫자로 바꾸지 않는다. */
  recruitmentId: string;
  category: MateCategory;
  title: string;
  content: string;
  status: MateRecruitmentStatus;
  /** 작성자의 사용자 번호(서버가 준 암호화 글자). 신고에 쓴다. 정지된 작성자는 서버가 비운다. */
  authorId?: string;
  /** 작성자 닉네임. 작성자가 탈퇴하면 서버가 비워 보내 빈 글자다. */
  authorNickname: string;
  /** 작성자가 탈퇴했는지. 서버 authorWithdrawn이 true일 때만 채운다. */
  authorWithdrawn?: boolean;
  place?: string;
  activityAt: string;
  deadlineAt: string;
  /** 공동구매 금액. priceType이 FIXED면 1인 금액, 아니면(SPLIT) 총액이다. */
  estimatedFee?: number;
  /** 공동구매 금액 방식. FIXED: 1인 금액, SPLIT: 총액을 참여 인원으로 나눔(N빵). 비우면 SPLIT으로 본다. */
  priceType?: 'FIXED' | 'SPLIT';
  nowParticipants: number;
  maxParticipants: number;
  full: boolean;
  createdAt: string;
  participating: MateParticipation;
  /** 서버가 판단한 참여 가능 여부(내보내진 사람·마감 등). 비우면 인원·상태로만 판단한다. */
  joinable?: boolean;
}

/** 탈퇴한 작성자 대신 보여 줄 이름 */
export const WITHDRAWN_AUTHOR_LABEL = '탈퇴한 사용자';

/** 화면에 보여 줄 작성자 이름. 탈퇴한 작성자는 닉네임 대신 고정 문구를 쓴다. */
export function authorDisplayName(post: Pick<RecruitmentSummary, 'authorNickname' | 'authorWithdrawn'>): string {
  return post.authorWithdrawn ? WITHDRAWN_AUTHOR_LABEL : post.authorNickname;
}

export interface MatePost extends RecruitmentSummary {
  bookmarked: boolean;
}

export interface MatePostDraft {
  category: MateCategory;
  title: string;
  content: string;
  place: string;
  activityAt: string;
  deadlineAt: string;
  /** 작성자를 제외하고 추가로 모집할 인원 */
  maxParticipants: number;
  estimatedFee: string;
}
