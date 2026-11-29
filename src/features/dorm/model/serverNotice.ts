import type { DormNotice } from './types';

// 서버 공지 한 건(NoticeResponseDto). 생성 타입의 Item과 같은 모양이지만 서버 코드 이름에 맞춰 여기에 적는다.
export interface ServerNotice {
  id: number;
  title: string;
  /** 게시일 'YYYY-MM-DD' */
  publishedAt: string;
  url: string;
}

/** 생활관 홈페이지에서 모아 온 공지라 출처는 하나다. 서버가 출처를 따로 주지 않는다. */
export const NOTICE_SOURCE = '생활관 홈페이지';

/** 게시일로부터 이 날수 안이면 새 공지로 표시한다(오늘 포함). */
export const NEW_NOTICE_DAYS = 3;

function dayStart(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function toDormNotice(notice: ServerNotice, today: Date): DormNotice {
  const [year, month, day] = notice.publishedAt.split('-').map(Number);
  const published = new Date(year ?? 0, (month ?? 1) - 1, day ?? 1);
  const daysAgo = Math.round((dayStart(today) - published.getTime()) / 86_400_000);
  const result: DormNotice = {
    id: String(notice.id),
    title: notice.title,
    source: NOTICE_SOURCE,
    postedAt: `${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')}`,
    url: notice.url,
  };
  if (daysAgo >= 0 && daysAgo < NEW_NOTICE_DAYS) result.isNew = true;
  return result;
}
