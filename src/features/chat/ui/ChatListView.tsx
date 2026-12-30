import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';

import { paths } from '@app/router/paths';
import { useGoBack } from '@shared/lib';
import { AlertDialog, Button, EmptyState, FilterChip, GlassCard, IconButton, InlineEmpty, PageHeader, SkeletonList, Toast } from '@shared/ui';

import { useChatRooms } from '../hooks/useChat';
import { BOT_ROOM, previewOf } from '../model/fixtures';
import type { ChatCategory, ChatRoomSummary } from '../model/types';
import { ChatAvatar } from './ChatAvatar';
import { chatCategoryLabel } from './chatCategoryStyle';
import { ChatIcon } from './ChatIcon';

const FILTERS: Array<[ChatCategory, string]> = [['all', '전체'], ['match', '매칭'], ['mate', '매이트'], ['admin', '운영']];

interface ChatListViewProps {
  now?: Date;
  /** 지금 이용할 수 없는 방이면 미리보기 대신 보일 문구. 안 읽은 수도 숨긴다. 이용할 수 있으면 null. */
  lockedPreview?: (room: ChatRoomSummary) => string | null;
  /** 내가 차단한 사람들. 아직 모르면 null. */
  blockedUserIds?: ReadonlySet<string> | null;
  /** 목록에서 지운 1:1 방의 상대. 차단한 동안만 숨긴다. */
  hiddenPartnerIds?: readonly string[];
  /** 방금 차단한 상대. 있으면 채팅방도 목록에서 지울지 묻는다. */
  askHidePartnerId?: string | null;
  onAnswerHide?: (partnerId: string, hide: boolean) => void;
}

export function ChatListView({ now: nowProp, lockedPreview, blockedUserIds, hiddenPartnerIds, askHidePartnerId = null, onAnswerHide }: ChatListViewProps = {}) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<ChatCategory>('all');
  const [toast, setToast] = useState('');
  const [now] = useState(() => nowProp ?? new Date());
  const server = useChatRooms(now);
  // 이룸봇은 서버 채팅방이 아니라 챗봇 질문 화면이라 늘 맨 위에 둔다.
  const rooms = useMemo(() => [BOT_ROOM, ...server.rooms]
    .filter((room) => filter === 'all' || room.category === filter)
    .filter((room) => !(room.partnerId && hiddenPartnerIds?.includes(room.partnerId) && (!blockedUserIds || blockedUserIds.has(room.partnerId))))
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))), [filter, server.rooms, hiddenPartnerIds, blockedUserIds]);
  const asked = askHidePartnerId ? server.rooms.find((room) => room.partnerId === askHidePartnerId) : undefined;

  const goBack = useGoBack(paths.home);

  return (
    <main className="min-h-dvh pb-[var(--safe-area-bottom)]">
      <h2 className="sr-only">CH-01 채팅 목록</h2>
      <PageHeader
        title="채팅"
        titleSize="page"
        leading={(
          <IconButton label="뒤로" variant="ghost" size="sm" onClick={goBack}>
            <ChatIcon name="arrow-left" className="size-6 text-fg-strong" />
          </IconButton>
        )}
        actions={(
          <IconButton label="검색" variant="ghost" size="sm" onClick={() => setToast('검색은 준비 중이에요')}>
            <ChatIcon name="search" className="size-[22px] text-fg-strong" />
          </IconButton>
        )}
      />

      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-5 pb-6 pt-4">
        <div className="-mx-5 -mb-9 -mt-3 flex gap-2 overflow-x-auto px-5 pb-9 pt-3 [scrollbar-width:none]" role="group" aria-label="채팅 유형">
          {FILTERS.map(([key, label]) => (
            <FilterChip key={key} selected={filter === key} onClick={() => setFilter(key)}>
              {label}
            </FilterChip>
          ))}
        </div>

        {server.isError ? (
          <div role="alert" className="flex items-center gap-3 rounded-[20px] bg-surface-card px-4 py-3 shadow-xs ring-1 ring-inset ring-glass-edge">
            <InlineEmpty icon="cloud-warning" tone="error" title="채팅 목록을 불러오지 못했어요" className="flex-1" />
            <Button variant="secondary" size="sm" onClick={() => void server.refetch()}>다시 시도</Button>
          </div>
        ) : null}
        {server.isPending ? (
          <SkeletonList variant="card" count={4} label="채팅 목록을 불러오는 중이에요" />
        ) : rooms.length ? (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {rooms.map((room) => {
              const blocked = Boolean(room.partnerId && blockedUserIds?.has(room.partnerId));
              const locked = lockedPreview?.(room) ?? (blocked ? '차단한 사용자예요' : null);
              const unread = locked === null ? room.unread : 0;
              return (
                <li key={room.id}>
                  <button
                    type="button"
                    aria-label={`${chatCategoryLabel[room.category]} 채팅 ${room.name}${unread ? `, 안 읽은 메시지 ${unread}개` : ''}`}
                    className={[
                      'flex w-full items-center gap-3 rounded-[24px] bg-surface-card px-3.5 py-3 text-left shadow-xs ring-1 ring-inset ring-glass-edge [backdrop-filter:var(--glass-filter)]',
                      'transition-transform duration-[var(--duration-fast)] active:scale-[0.985] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
                    ].join(' ')}
                    onClick={() => navigate(paths.chatRoom(room.id), { state: { chatStack: true } })}
                  >
                    <ChatAvatar room={room} />
                    <span className="min-w-0 flex-1">
                      <span className="mb-[3px] flex items-center gap-1.5">
                        <span className="min-w-0 flex-1 truncate text-body font-bold text-fg-strong">{room.name}</span>
                        {room.pinned ? <ChatIcon name="pin" className="size-[13px] shrink-0 text-fg-subtle" /> : null}
                        {room.lastAt ? <span className="shrink-0 text-micro text-fg-muted">{room.lastAt}</span> : null}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className={`min-w-0 flex-1 truncate text-[13px] ${blocked ? 'text-fg-subtle' : 'text-fg-body'}`}>{locked ?? previewOf(room)}</span>
                        {unread ? (
                          <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-pill bg-primary px-1.5 text-micro font-bold text-fg-on-brand">{unread}</span>
                        ) : null}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <GlassCard padding="none">
            <EmptyState
              art="chat"
              title="아직 채팅이 없어요"
              description="매칭되거나 매이트 모집에 참여하면 채팅이 시작돼요."
            />
          </GlassCard>
        )}
      </div>
      <AlertDialog
        open={asked !== undefined}
        title={`${asked?.name ?? ''} 님을 차단했어요`}
        description={<>채팅방도 목록에서 지울까요?<br />신고할 때 필요하면 남겨 두세요</>}
        cancelLabel="남겨두기"
        confirmLabel="지우기"
        confirmVariant="danger"
        onCancel={() => askHidePartnerId && onAnswerHide?.(askHidePartnerId, false)}
        onConfirm={() => {
          if (!askHidePartnerId) return;
          onAnswerHide?.(askHidePartnerId, true);
          setToast('채팅방을 지웠어요');
        }}
      />
      <Toast open={Boolean(toast)} onDismiss={() => setToast('')}>{toast}</Toast>
    </main>
  );
}
