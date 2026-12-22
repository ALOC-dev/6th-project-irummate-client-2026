import type { ReactNode } from 'react';

import { Avatar, BottomSheet, Button, MetaLine } from '@shared/ui';

import { estimateFeePerPerson } from '../model/estimateFeePerPerson';
import { formatCreatedAt, formatShortDateTime } from '../model/formatDateTime';
import { authorDisplayName, type MatePost } from '../model/types';
import { MateIcon } from './MateIcon';

interface MatePostSheetProps {
  post: MatePost | null;
  /** 참여·취소 요청을 보내는 중 */
  joining?: boolean;
  onClose: () => void;
  onBookmark: () => void;
  onJoin: () => void;
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-fg-muted">{label}</dt>
      <dd className="m-0 font-semibold text-fg-strong">{children}</dd>
    </>
  );
}

export function MatePostSheet({ post, joining = false, onClose, onBookmark, onJoin }: MatePostSheetProps) {
  if (!post) return null;

  const isGroupBuy = post.category === 'GROUP_BUY';
  const isMine = post.participating === 'MINE';
  const joined = post.participating === 'JOINED';
  const authorName = authorDisplayName(post);
  // 서버가 참여할 수 없다고 하면(내보내진 사람·마감 등) 인원이 남아도 끝난 모집으로 본다.
  const isFull = post.full || post.nowParticipants >= post.maxParticipants || post.joinable === false;
  const feePerPerson = estimateFeePerPerson(post);

  return (
    <BottomSheet
      open
      title={post.title}
      onClose={onClose}
      footer={joined ? (
        <Button variant="secondary" size="lg" fullWidth loading={joining} onClick={onJoin}>참여 취소</Button>
      ) : (
        <Button size="lg" fullWidth disabled={isMine || isFull} loading={joining} onClick={onJoin}>
          {isMine ? '내가 만든 모집이에요' : isFull ? '모집이 끝났어요' : <><MateIcon name="hand-heart" className="size-5" />참여하기</>}
        </Button>
      )}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2.5">
          <Avatar name={authorName} size={36} decorative />
          <div className="min-w-0 flex-1">
            <p className={['m-0 text-body-sm font-bold', post.authorWithdrawn ? 'text-fg-muted' : 'text-fg-strong'].join(' ')}>{authorName}</p>
            <MetaLine items={['모집자', formatCreatedAt(post.createdAt)]} className="text-caption text-fg-muted" />
          </div>
          <button
            type="button"
            aria-pressed={post.bookmarked}
            className={[
              'inline-flex h-11 shrink-0 items-center gap-1.5 rounded-pill bg-glass-input px-4 text-body-sm font-bold ring-1 ring-inset ring-border-subtle',
              'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
              post.bookmarked ? 'text-primary-strong' : 'text-fg-body',
            ].join(' ')}
            onClick={onBookmark}
          >
            <MateIcon name="bookmark" className={['size-[18px]', post.bookmarked ? 'text-fg-brand' : 'text-ink-300'].join(' ')} />
            {post.bookmarked ? '저장됨' : '저장'}
          </button>
        </div>
        <dl className="m-0 grid grid-cols-[64px_1fr] gap-y-2 rounded-card bg-glass-soft px-4 py-3 text-body-sm ring-1 ring-inset ring-glass-edge">
          {!isGroupBuy && post.place ? <InfoRow label="장소">{post.place}</InfoRow> : null}
          {feePerPerson !== undefined ? (
            <InfoRow label="금액">
              <span className="flex flex-col gap-0.5">
                <span>1인 {feePerPerson.toLocaleString('ko-KR')}원</span>
                {post.priceType === 'FIXED' ? null : (
                  <MetaLine items={['N빵', `총 ${post.estimatedFee?.toLocaleString('ko-KR') ?? ''}원`]} className="text-caption font-normal text-fg-muted" />
                )}
              </span>
            </InfoRow>
          ) : null}
          <InfoRow label="인원">{post.nowParticipants} / {post.maxParticipants}명</InfoRow>
          <InfoRow label={isGroupBuy ? '수령' : '활동'}>{formatShortDateTime(post.activityAt)}</InfoRow>
          <InfoRow label="마감">{formatShortDateTime(post.deadlineAt)}</InfoRow>
        </dl>
      </div>
    </BottomSheet>
  );
}
