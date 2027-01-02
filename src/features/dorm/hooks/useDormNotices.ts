import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { findNoticePage, findNotices } from '../api/noticeApi';
import { toDormNotice } from '../model/serverNotice';
import type { DormNotice } from '../model/types';

export const dormKeys = {
  all: ['dorm'] as const,
  notices: () => [...dormKeys.all, 'notices'] as const,
  noticeList: () => [...dormKeys.all, 'notice-list'] as const,
  allSchedules: () => [...dormKeys.all, 'schedules'] as const,
  schedules: (from: string) => [...dormKeys.allSchedules(), from] as const,
};

/** 홈에 보일 최신 생활관 공지 */
export function useDormNotices(today: Date) {
  const query = useQuery({ queryKey: dormKeys.notices(), queryFn: () => findNotices() });
  const notices = useMemo<DormNotice[]>(() => (query.data ?? []).map((notice) => toDormNotice(notice, today)), [query.data, today]);
  return { ...query, notices };
}

/** 전체 공지(최신순). 다음 쪽은 fetchNextPage로 더 불러온다. */
export function useDormNoticeList(today: Date) {
  const query = useInfiniteQuery({
    queryKey: dormKeys.noticeList(),
    queryFn: ({ pageParam }) => findNoticePage(pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
  const notices = useMemo<DormNotice[]>(() => {
    // 쪽 번호 방식이라, 보는 사이 새 공지가 올라오면 앞 쪽의 마지막 글이 다음 쪽에 한 번 더 온다. 번호로 한 번만 둔다.
    const byId = new Map((query.data?.pages ?? []).flatMap((page) => page.items).map((notice) => [notice.id, notice]));
    return [...byId.values()].map((notice) => toDormNotice(notice, today));
  }, [query.data, today]);
  return { ...query, notices };
}
