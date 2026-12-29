import { Fragment, useMemo, useState, type ReactNode } from 'react';

import { isAppError } from '@shared/api';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

import { paths } from '@app/router/paths';
import { Button, EmptyState, FilterChip, GlassCard, IconButton, PageHeader, SkeletonList, Toast } from '@shared/ui';

import {
  useCreateMatePost,
  useMatePost,
  useMatePostList,
  useToggleBookmark,
  useToggleJoin,
} from '../hooks/useMatePosts';
import { compareDeadlineAt, isRecruitmentOpen } from '../model/recruitmentRules';
import {
  mateCategories,
  mateCategoryLabels,
  type MateCategoryFilter,
  type MatePost,
  type MatePostDraft,
  type MateSort,
} from '../model/types';
import { MateComposeOverlay } from './MateComposeOverlay';
import { MateIcon } from './MateIcon';
import { MateCategoryIcon } from './MateCategoryIcon';
import { MatePostCard } from './MatePostCard';
import { MatePostSheet } from './MatePostSheet';
import { SwipeToReport } from './SwipeToReport';

const SORTS: Array<[MateSort, string]> = [['new', '최신순'], ['closing', '마감 임박순']];

// 서버가 알려 준 이유가 있으면 그대로, 없으면 기본 문구를 보인다.
function errorText(error: unknown, fallback: string) {
  return isAppError(error) && error.message ? error.message : fallback;
}

interface MateBoardProps {
  /** 카드를 밀어 신고를 눌렀을 때. 넘기지 않으면 밀리지 않는다. */
  onReport?: (post: MatePost) => void;
  /** 신고할 수 있는 첫 글 바로 위에 둘 안내. 다른 feature 컴포넌트라 페이지가 넘긴다. */
  reportHint?: ReactNode;
  /** 그 글의 카드를 살짝 밀어 보여 줄지 */
  reportDemo?: boolean;
  onReportOpened?: () => void;
}

// 내 글과 작성자 번호가 없는 글(정지된 작성자)은 신고할 수 없다.
const canReport = (post: MatePost) => Boolean(post.authorId) && post.participating !== 'MINE';

export function MateBoard({ onReport, reportHint, reportDemo = false, onReportOpened }: MateBoardProps = {}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [category, setCategory] = useState<MateCategoryFilter>('ALL');
  const [sort, setSort] = useState<MateSort>('new');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [toast, setToast] = useState('');
  const selectedId = searchParams.get('post');
  const composeOpen = searchParams.get('compose') === '1';
  const list = useMatePostList({ category: category === 'ALL' ? null : category, sort, bookmarkedOnly });
  const { posts } = list;
  const listedPost = posts.find((post) => post.recruitmentId === selectedId) ?? null;
  const detail = useMatePost(selectedId, !listedPost && !list.isPending);
  const selectedPost = listedPost ?? detail.data ?? null;
  const bookmark = useToggleBookmark();
  const join = useToggleJoin();
  const create = useCreateMatePost();
  const overlayWasPushed = Boolean((location.state as { mateOverlay?: boolean } | null)?.mateOverlay);

  const visiblePosts = useMemo(() => {
    const filtered = posts.filter((post) => {
      if (!isRecruitmentOpen(post)) return false;
      if (post.full && post.participating === 'NONE') return false;
      if (category !== 'ALL' && post.category !== category) return false;
      if (bookmarkedOnly && !post.bookmarked) return false;
      return true;
    });
    if (sort === 'closing') {
      return [...filtered].sort(compareDeadlineAt);
    }
    return filtered;
  }, [bookmarkedOnly, category, posts, sort]);

  const firstReportableId = visiblePosts.find(canReport)?.recruitmentId;

  const toggleBookmark = (target: MatePost) => {
    bookmark.mutate({ post: target }, {
      onError: (error) => setToast(errorText(error, '즐겨찾기를 바꾸지 못했어요')),
    });
    setToast(target.bookmarked ? '즐겨찾기에서 해제했어요' : '즐겨찾기에 저장했어요');
  };

  const bookmarkCount = posts.filter((post) => post.bookmarked).length;
  const emptyTitle = bookmarkedOnly
    ? bookmarkCount ? '이 카테고리에 저장한 글이 없어요' : '저장한 모집 글이 없어요'
    : '조건에 맞는 모집 글이 없어요';
  const emptyDescription = bookmarkedOnly
    ? bookmarkCount ? '다른 카테고리를 선택하거나 즐겨찾기 필터를 꺼보세요' : '모집 카드의 북마크를 눌러 관심 있는 글을 저장해 보세요'
    : '다른 카테고리를 선택해 보세요';

  const toggleJoin = (target: MatePost) => {
    if (target.participating === 'MINE' || join.isPending) return;
    const leaving = target.participating === 'JOINED';
    join.mutate({ post: target }, {
      onSuccess: () => {
        closeOverlay();
        setToast(leaving ? '참여를 취소했어요' : '참여했어요! 단체 채팅방이 열렸어요');
      },
      onError: (error) => setToast(errorText(error, leaving ? '참여를 취소하지 못했어요' : '참여하지 못했어요')),
    });
  };

  // 실패하면 작성 창과 입력을 그대로 두도록 오류를 다시 던진다.
  const createPost = async (draft: MatePostDraft) => {
    try {
      await create.mutateAsync(draft);
    } catch (error) {
      setToast(errorText(error, '모집 글을 올리지 못했어요'));
      throw error;
    }
    closeOverlay();
    setToast('모집 글을 올렸어요');
  };

  const closeOverlay = () => {
    if (overlayWasPushed) navigate(-1);
    else navigate(paths.mate, { replace: true });
  };

  return (
    <main className="min-h-dvh pb-[var(--bottom-nav-clearance)]">
      <h2 className="sr-only">MT-01 매이트</h2>
      <PageHeader
        title={<img src="/brand/mate-wordmark-blue.png" alt="매이트" className="block h-[var(--wordmark-height)] w-auto" />}
        actions={(
          <>
            <IconButton label="검색" variant="ghost" size="sm" onClick={() => setToast('검색은 준비 중이에요')}>
              <MateIcon name="search" className="size-[22px] text-fg-strong" />
            </IconButton>
            <IconButton label="채팅" variant="ghost" size="sm" onClick={() => navigate(paths.chats)}>
              <MateIcon name="chat" className="size-[22px] text-fg-brand" />
            </IconButton>
          </>
        )}
      />

      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-5 pb-6 pt-4">
        <div className="-mx-5 -mb-9 -mt-3 flex gap-2 overflow-x-auto px-5 pb-9 pt-3 [scrollbar-width:none]" role="group" aria-label="매이트 카테고리">
          {mateCategories.map((item) => (
            <FilterChip
              key={item}
              selected={category === item}
              leading={item === 'ALL' ? undefined : <MateCategoryIcon category={item} className="size-[18px]" />}
              onClick={() => setCategory(item)}
            >
              {mateCategoryLabels[item]}
            </FilterChip>
          ))}
        </div>

        <div className="flex flex-col gap-2.5">
          <div role="tablist" aria-label="정렬" className="flex h-11 gap-1 rounded-pill bg-glass-soft p-1 ring-1 ring-inset ring-glass-edge [backdrop-filter:var(--glass-filter)]">
            {SORTS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={sort === key}
                className={[
                  'flex-1 rounded-pill text-body-sm transition-[background-color,box-shadow,color] duration-[var(--duration-base)]',
                  'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
                  sort === key ? 'bg-surface-card font-bold text-fg-brand shadow-sm' : 'font-semibold text-fg-muted',
                ].join(' ')}
                onClick={() => setSort(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="m-0 text-[13px] font-semibold text-fg-muted">{bookmarkedOnly ? '저장한 글' : '모집 글'} {visiblePosts.length}개</p>
            <button
              type="button"
              aria-pressed={bookmarkedOnly}
              className={[
                'inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill px-3.5 text-[13px] font-bold',
                'transition-[background-color,color,box-shadow] duration-[var(--duration-base)] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
                bookmarkedOnly
                  ? 'bg-primary text-fg-on-brand shadow-brand'
                  : 'bg-surface-card text-fg-body shadow-xs ring-1 ring-inset ring-glass-edge [backdrop-filter:var(--glass-filter)]',
              ].join(' ')}
              onClick={() => setBookmarkedOnly((value) => !value)}
            >
              <MateIcon name="bookmark" className={['size-4', bookmarkedOnly ? 'fill-current' : ''].join(' ')} />
              즐겨찾기만 보기
            </button>
          </div>
        </div>

        {list.isPending ? (
          <SkeletonList variant="card" count={3} label="모집 글을 불러오는 중이에요" />
        ) : list.isError ? (
          <GlassCard padding="none">
            <EmptyState
              tone="error"
              art="hand-heart"
              title="모집 글을 불러오지 못했어요"
              description="잠시 후 다시 시도해 주세요."
              action={<Button variant="secondary" size="sm" onClick={() => void list.refetch()}>다시 시도</Button>}
            />
          </GlassCard>
        ) : visiblePosts.length ? (
          <div className="flex flex-col gap-3">
            {visiblePosts.map((post) => {
              const card = (
                <MatePostCard
                  key={post.recruitmentId}
                  post={post}
                  onOpen={() => navigate(paths.matePost(post.recruitmentId), { state: { mateOverlay: true } })}
                  onBookmark={() => toggleBookmark(post)}
                />
              );
              if (!onReport || !canReport(post)) return card;
              const first = post.recruitmentId === firstReportableId;
              return (
                <Fragment key={post.recruitmentId}>
                  {first ? reportHint : null}
                  <SwipeToReport
                    label={`모집 글 신고: ${post.title}`}
                    demo={first && reportDemo}
                    onReport={() => onReport(post)}
                    onOpened={onReportOpened}
                  >
                    {card}
                  </SwipeToReport>
                </Fragment>
              );
            })}
          </div>
        ) : list.hasNextPage ? null : (
          <GlassCard padding="none">
            <EmptyState
              art={bookmarkedOnly ? 'bookmark' : 'search'}
              title={emptyTitle}
              description={emptyDescription}
            />
          </GlassCard>
        )}
        {!list.isPending && !list.isError && list.hasNextPage ? (
          <div className="flex justify-center">
            <Button variant="ghost" size="sm" loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
              모집 글 더 보기
            </Button>
          </div>
        ) : null}
      </div>

      <button
        type="button"
        aria-label="모집하기"
        className={[
          'fixed bottom-[calc(var(--bottom-nav-clearance)+12px)] right-[max(20px,calc(50vw-220px))] z-30 flex size-[62px] items-center justify-center rounded-pill',
          'bg-primary text-fg-on-brand shadow-brand transition-transform duration-[var(--duration-fast)] active:scale-90',
          'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
        ].join(' ')}
        onClick={() => navigate(paths.mateCompose, { state: { mateOverlay: true } })}
      >
        <MateIcon name="plus" className="size-7" />
      </button>

      <MatePostSheet
        post={selectedPost}
        onClose={closeOverlay}
        joining={join.isPending}
        onBookmark={() => selectedPost && toggleBookmark(selectedPost)}
        onJoin={() => selectedPost && toggleJoin(selectedPost)}
      />
      <MateComposeOverlay open={composeOpen} submitting={create.isPending} onClose={closeOverlay} onSubmit={createPost} />

      <Toast open={Boolean(toast)} position="above-nav" onDismiss={() => setToast('')}>
        {toast}
      </Toast>
    </main>
  );
}
