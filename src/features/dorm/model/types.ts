export interface DormNotice {
  id: string;
  title: string;
  postedAt: string;
  isNew?: boolean;
  url?: string;
}

export type DormEventCategory = '신청' | '점검' | '행사' | '생활';

export interface DormEvent {
  id: string;
  /** 시작한 날(YYYY-MM-DD, 한국 시간) */
  date: string;
  /** 여러 날 일정의 마지막 날(포함). 하루짜리면 없다. */
  endDate?: string;
  title: string;
  detail?: string;
  category: DormEventCategory;
}
