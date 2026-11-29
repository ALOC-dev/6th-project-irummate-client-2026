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
  recruitmentId: number;
  category: MateCategory;
  title: string;
  content: string;
  status: MateRecruitmentStatus;
  authorNickname: string;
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
