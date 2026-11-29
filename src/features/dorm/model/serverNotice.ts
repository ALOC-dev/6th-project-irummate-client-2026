import type { DormNotice } from './types';

// 서버 공지 한 건(NoticeResponseDto). 생성 타입의 Item과 같은 모양이지만 서버 코드 이름에 맞춰 여기에 적는다.
export interface ServerNotice {
  id: number;
  title: string;
  /** 게시일 'YYYY-MM-DD' */
  publishedAt: string;
  url: string;
}

/**
 * 생활관 홈페이지 공지는 제목이 대부분 '[생활관]'으로 시작한다.
 * 화면이 이미 '기숙사 공지'라서 겹치는 말머리는 뗀다. 다른 말머리([RC] 등)는 정보라 남긴다.
 */
const DORM_PREFIX = /^\s*\[\s*생활관\s*\]\s*/;

export function stripDormPrefix(title: string): string {
  const stripped = title.replace(DORM_PREFIX, '');
  return stripped || title;
}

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
    title: stripDormPrefix(notice.title),
    postedAt: `${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')}`,
    url: notice.url,
  };
  if (daysAgo >= 0 && daysAgo < NEW_NOTICE_DAYS) result.isNew = true;
  return result;
}
