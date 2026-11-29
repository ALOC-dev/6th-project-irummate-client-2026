import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import {
  createRecruitment,
  getMyBookmarks,
  getRecruitment,
  getRecruitments,
  joinRecruitment,
  leaveRecruitment,
  setBookmark,
  type MateCursor,
  type MatePage,
} from '../api/mateApi';
import type { MateCategory, MatePost, MatePostDraft, MateSort } from '../model/types';

export const mateKeys = {
  all: ['mate-post'] as const,
  list: (category: MateCategory | null, sort: MateSort) => [...mateKeys.all, 'list', category ?? 'ALL', sort] as const,
  bookmarks: () => [...mateKeys.all, 'bookmarks'] as const,
  detail: (recruitmentId: string) => [...mateKeys.all, 'detail', recruitmentId] as const,
};

interface MateListOptions {
  category: MateCategory | null;
  sort: MateSort;
  bookmarkedOnly: boolean;
}

/** 모집 글 목록. 즐겨찾기만 보기면 저장한 글 목록을 받는다(분류는 화면에서 거른다). */
export function useMatePostList({ category, sort, bookmarkedOnly }: MateListOptions) {
  const query = useInfiniteQuery({
    queryKey: bookmarkedOnly ? mateKeys.bookmarks() : mateKeys.list(category, sort),
    queryFn: ({ pageParam }) => (bookmarkedOnly ? getMyBookmarks(pageParam) : getRecruitments({ category, sort }, pageParam)),
    initialPageParam: null as MateCursor | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
  const posts = useMemo(() => (query.data?.pages ?? []).flatMap((page) => page.items), [query.data]);
  return { ...query, posts };
}

/** 목록에 없는 글(알림에서 바로 연 글 등)을 하나 받는다. */
export function useMatePost(recruitmentId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: mateKeys.detail(recruitmentId ?? ''),
    queryFn: () => getRecruitment(recruitmentId ?? ''),
    enabled: enabled && Boolean(recruitmentId),
  });
}

// 저장해 둔 목록·상세 안의 같은 글을 한꺼번에 고친다(즐겨찾기를 누르자마자 보이게).
function updateCachedPost(queryClient: QueryClient, recruitmentId: number, update: (post: MatePost) => MatePost) {
  queryClient.setQueriesData<InfiniteData<MatePage> | MatePost>({ queryKey: mateKeys.all }, (data) => {
    if (!data) return data;
    if ('pages' in data) {
      return {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          items: page.items.map((post) => (post.recruitmentId === recruitmentId ? update(post) : post)),
        })),
      };
    }
    return data.recruitmentId === recruitmentId ? update(data) : data;
  });
}

export function useToggleBookmark() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ post }: { post: MatePost }) => setBookmark(post.recruitmentId, !post.bookmarked),
    onMutate: async ({ post }) => {
      await queryClient.cancelQueries({ queryKey: mateKeys.all });
      updateCachedPost(queryClient, post.recruitmentId, (current) => ({ ...current, bookmarked: !post.bookmarked }));
    },
    onError: (_error, { post }) => {
      updateCachedPost(queryClient, post.recruitmentId, (current) => ({ ...current, bookmarked: post.bookmarked }));
    },
    // 즐겨찾기 목록은 넣고 빼는 글이 달라지므로 다시 받는다.
    onSettled: () => queryClient.invalidateQueries({ queryKey: mateKeys.bookmarks() }),
  });
}

/** 참여·참여 취소. 인원·상태는 서버가 정하므로 끝나면 목록과 상세를 다시 받는다. */
export function useToggleJoin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ post }: { post: MatePost }) =>
      (post.participating === 'JOINED' ? leaveRecruitment(post.recruitmentId) : joinRecruitment(post.recruitmentId)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: mateKeys.all }),
  });
}

export function useCreateMatePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (draft: MatePostDraft) => createRecruitment(draft),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: mateKeys.all }),
  });
}
