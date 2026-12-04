import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { findNotices } from '../api/noticeApi';
import { toDormNotice } from '../model/serverNotice';
import type { DormNotice } from '../model/types';

export const dormKeys = {
  all: ['dorm'] as const,
  notices: () => [...dormKeys.all, 'notices'] as const,
  schedules: (from: string) => [...dormKeys.all, 'schedules', from] as const,
};

/** 홈에 보일 최신 생활관 공지 */
export function useDormNotices(today: Date) {
  const query = useQuery({ queryKey: dormKeys.notices(), queryFn: () => findNotices() });
  const notices = useMemo<DormNotice[]>(() => (query.data ?? []).map((notice) => toDormNotice(notice, today)), [query.data, today]);
  return { ...query, notices };
}
