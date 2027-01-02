import { Fragment, useCallback, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';

import { paths } from '@app/router/paths';
import { Avatar, BottomSheet, Button, EmptyState, IconButton, MetaLine, PageHeader, Skeleton, splitMeta, Toast } from '@shared/ui';

import { useChatbot, useChatMessages, useChatRooms, useMarkRoomRead } from '../hooks/useChat';
import { CHAT_MESSAGE_MAX_LENGTH } from '../model/chatEvents';
import { BOT_ROOM } from '../model/fixtures';
import { formatMessageTime } from '../model/serverChat';
import type { ChatMessage, ChatRoomSummary } from '../model/types';
import { useChatSocket } from '../socket/ChatSocketHost';
import { ChatAvatar } from './ChatAvatar';
import { ChatIcon } from './ChatIcon';
import { BlockedMessage } from './BlockedMessage';
import { BotAnswerReveal } from './BotAnswerReveal';
import { BotTyping } from './BotTyping';
import { MessageMenu, type PressedMessage } from './MessageMenu';
import { MyMessageBubble } from './MyMessageBubble';
import { OtherMessageBubble } from './OtherMessageBubble';
import { RoomMenuSheet, type RoomMenuItem } from './RoomMenuSheet';

function dayLabel(date: Date) {
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${'일월화수목금토'[date.getDay()]}요일`;
}

/** 이룸봇 대화에서 이 메시지 위에 날짜를 둘지. 앞 메시지와 날이 다르면 둔다. 첫인사 바로 뒤는 맨 위 날짜가 대신한다. */
function startsNewDay(message: ChatMessage, previous: ChatMessage | undefined) {
  if (!message.createdAt || !previous?.createdAt) return false;
  return new Date(message.createdAt).toDateString() !== new Date(previous.createdAt).toDateString();
}

interface ChatRoomViewProps {
  today?: Date;
  /** 로그인한 사용자 번호(서버가 준 글자). 내 메시지를 가려내는 데 쓴다. 페이지가 세션에서 넘긴다. */
  myUserId?: string | null;
  /**
   * 머리글 아래에 붙일 배너(매칭 방의 최종 확정 패널 등). 다른 feature 컴포넌트라 페이지가 골라 넘긴다.
   * refreshRoom은 채팅방 정보를 서버에서 다시 받는다.
   */
  renderBanner?: (room: ChatRoomSummary, refreshRoom: () => void) => ReactNode;
  /** 이룸봇 첫 질문 전에 보일 국외이전 동의서와 동의 체크. 다른 feature 컴포넌트라 페이지가 넘긴다. 이룸봇 방에서는 꼭 넘긴다(없으면 동의 시트가 뜨지 않아 질문이 나가지 않는다). */
  botConsent?: { title: string; render(checked: boolean, onToggle: () => void): ReactNode };
  /** 상대 메시지를 꾹 눌러 신고하기를 골랐을 때. 넘기지 않으면 메뉴가 뜨지 않는다. */
  onReportMessage?: (message: ChatMessage, room: ChatRoomSummary) => void;
  /** 상대 메시지를 꾹 눌러 차단하기를 골랐을 때 */
  onBlockSender?: (message: ChatMessage, room: ChatRoomSummary) => void;
  /** 1:1 방 더보기의 신고하기·차단하기·목록에서 지우기. 넘기지 않으면 더보기 버튼이 없다. */
  partnerActions?: { onReport: (room: ChatRoomSummary) => void; onBlock: (room: ChatRoomSummary) => void; onHide: (room: ChatRoomSummary) => void };
  /** 내가 차단한 사람들. 1:1 방은 입력란을 닫고, 단체방은 그 사람의 메시지를 접는다. 아직 모르면 null. */
  blockedUserIds?: ReadonlySet<string> | null;
  /** 가장 최근의 상대 메시지 아래에 둘 신고 안내. 다른 feature 컴포넌트라 페이지가 넘긴다. */
  reportHint?: ReactNode;
  /** 그 말풍선이 눌리는 모습을 보여 줄지 */
  reportDemo?: boolean;
  /** 꾹 눌러 연 메뉴가 닫혔을 때 */
  onReportMenuClosed?: () => void;
}

export function ChatRoomView({
  today = new Date(),
  myUserId = null,
  renderBanner,
  botConsent,
  onReportMessage,
  reportHint,
  reportDemo = false,
  onReportMenuClosed,
  onBlockSender,
  partnerActions,
  blockedUserIds,
}: ChatRoomViewProps) {
  const { roomId = '' } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const isBot = roomId === BOT_ROOM.id;
  const [now] = useState(today);
  const rooms = useChatRooms(now);
  const room = isBot ? BOT_ROOM : rooms.rooms.find((item) => item.id === roomId);
  const readable = Boolean(room) && !isBot;
  const history = useChatMessages(roomId, myUserId, readable);
  const partnerBlocked = Boolean(room?.partnerId && blockedUserIds?.has(room.partnerId));
  // 차단한 방의 읽음 처리는 서버가 거절한다(403). 차단 목록을 알기 전에는 보내지 않는다.
  useMarkRoomRead(roomId, !readable || partnerBlocked || (room?.partnerId && blockedUserIds === null) ? null : history.newestId);
  const bot = useChatbot(myUserId);
  const [consentChecked, setConsentChecked] = useState(false);
  const socket = useChatSocket();
  // 확인을 기다리는 내 메시지는 서버 메시지 뒤에 붙인다. 확인을 받으면 서버 메시지로 바뀐다.
  const pending = useMemo<ChatMessage[]>(() => (socket?.pending ?? [])
    .filter((item) => String(item.roomId) === roomId)
    .map((item) => {
      const message: ChatMessage = {
        id: `pending-${item.clientMessageId}`,
        pendingId: item.clientMessageId,
        renderKey: item.clientMessageId,
        roomId,
        sender: 'me',
        text: item.text,
        sentAt: formatMessageTime(item.createdAt),
        status: item.status,
      };
      if (item.failure) message.failure = item.failure;
      return message;
    }), [socket?.pending, roomId]);
  const messages: ChatMessage[] = isBot ? bot.messages : [...history.messages, ...pending];
  // 방에 들어올 때 이미 있던 내 메시지는 움직이지 않는다. 이 방에서 새로 보낸 것만 올라온다.
  const [entered, setEntered] = useState({ roomId, keys: new Set(messages.map((message) => message.renderKey)) });
  if (entered.roomId !== roomId) setEntered({ roomId, keys: new Set(messages.map((message) => message.renderKey)) });
  // 지난 이룸봇 대화가 있으면 마지막 대화가 보이는 곳에서 연다.
  const endRef = useRef<HTMLDivElement>(null);
  const restored = isBot && bot.restoredIds.size > 0;
  useLayoutEffect(() => {
    if (restored) endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [restored]);
  const [draft, setDraft] = useState('');
  const [toast, setToast] = useState('');
  const [pressed, setPressed] = useState<(PressedMessage & { message: ChatMessage }) | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [roomMenuOpen, setRoomMenuOpen] = useState(false);
  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    onReportMenuClosed?.();
  }, [onReportMenuClosed]);
  // 안내는 처음 붙은 메시지에 그대로 둔다. 새 메시지가 와도 옮겨 다니지 않는다.
  const [hintMessageId, setHintMessageId] = useState<string | null>(null);
  if (hintMessageId === null && reportHint && !isBot) {
    const latest = messages.findLast((message) => message.sender !== 'me' && message.senderId);
    if (latest) setHintMessageId(latest.id);
  }

  if (!isBot && rooms.isPending) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col gap-4 px-5 pt-[calc(var(--safe-area-top)+88px)]">
        <h2 className="sr-only">CH-02 채팅방</h2>
        <div role="status" className="flex flex-col gap-4">
          <span className="sr-only">채팅방을 불러오는 중이에요</span>
          <Skeleton className="h-10 w-3/5 rounded-[20px]" />
          <Skeleton className="h-10 w-2/5 self-end rounded-[20px]" />
          <Skeleton className="h-16 w-2/3 rounded-[20px]" />
          <Skeleton className="h-10 w-1/2 self-end rounded-[20px]" />
        </div>
      </main>
    );
  }

  if (!isBot && rooms.isError) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-5 pt-[var(--safe-area-top)]">
        <h2 className="sr-only">CH-02 채팅방</h2>
        <EmptyState
          tone="error"
          art="chat"
          title="채팅방을 불러오지 못했어요"
          description="잠시 후 다시 시도해 주세요."
          action={<Button onClick={() => void rooms.refetch()}>다시 시도</Button>}
        />
      </main>
    );
  }

  if (!room) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-5 pt-[var(--safe-area-top)]">
        <h2 className="sr-only">CH-02 채팅방</h2>
        <EmptyState
          art="chat"
          title="채팅방을 찾을 수 없어요"
          description="삭제되었거나 참여할 수 없는 채팅방이에요."
          action={<Button onClick={() => navigate(paths.chats, { replace: true })}>채팅 목록으로</Button>}
        />
      </main>
    );
  }


  const banner = renderBanner?.(room, () => void rooms.refetch());
  const showNames = Boolean(room.group) || room.category === 'admin' || room.category === 'bot';

  const roomMenu: RoomMenuItem[] = room.category !== 'match' || !room.partnerId || !partnerActions ? [] : [
    { icon: 'report', label: '신고하기', onSelect: () => partnerActions.onReport(room) },
    partnerBlocked
      ? { icon: 'trash', label: '목록에서 지우기', onSelect: () => partnerActions.onHide(room) }
      : { icon: 'block', label: '차단하기', onSelect: () => partnerActions.onBlock(room) },
  ];

  const goBack = () => {
    const pushedFromList = Boolean((location.state as { chatStack?: boolean } | null)?.chatStack);
    if (pushedFromList) navigate(-1);
    else navigate(paths.chats, { replace: true });
  };

  // 사람 채팅방의 메시지는 실시간 연결로 보낸다. 연결이 잠시 끊겨 있어도 대기로 두었다가 연결되면 보낸다.
  const send = (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    if (!isBot) {
      if (room.closed) {
        setToast('끝난 채팅방이라 메시지를 보낼 수 없어요');
        return;
      }
      if (!socket) {
        setToast('메시지 보내기는 준비 중이에요');
        return;
      }
      socket.send(Number(roomId), text);
      setDraft('');
      return;
    }
    void bot.send(text, () => setDraft(''));
  };

  // 동의를 저장하지 못하면(409 등) 내용을 다시 확인하고 직접 체크하게 한다.
  const agreeConsent = () => {
    setConsentChecked(false);
    void bot.agree(() => setDraft(''));
  };
  // 취소하면 동의도 질문도 보내지 않고, 쓴 질문은 입력창에 남긴다.
  const cancelConsent = () => {
    setConsentChecked(false);
    const text = bot.cancel();
    if (text) setDraft(text);
  };

  return (
    <main className="flex min-h-dvh flex-col">
      <h2 className="sr-only">CH-02 채팅방</h2>
      <PageHeader
        titleSize="compact"
        leading={(
          <>
            <IconButton label="뒤로" variant="ghost" size="sm" onClick={goBack}>
              <ChatIcon name="arrow-left" className="size-6 text-fg-strong" />
            </IconButton>
            <ChatAvatar room={room} size="sm" />
          </>
        )}
        title={room.name}
        subtitle={partnerBlocked ? '차단한 사용자예요' : room.subtitle ? <MetaLine items={splitMeta(room.subtitle)} /> : undefined}
        actions={roomMenu.length ? (
          <IconButton label="더보기" variant="ghost" size="sm" onClick={() => setRoomMenuOpen(true)}>
            <ChatIcon name="more" className="size-6 text-fg-strong" />
          </IconButton>
        ) : undefined}
      />

      {/* 배너 컴포넌트가 아무것도 그리지 않으면(확정과 상관없는 상태) 자리도 비운다. */}
      {banner ? <div className="mx-auto w-full max-w-[480px] px-4 pt-3 empty:hidden">{banner}</div> : null}

      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-1 px-4 pb-3 pt-4" aria-live="polite">
        {!isBot && history.hasNextPage ? (
          <div className="mb-2 flex justify-center">
            <Button variant="ghost" size="sm" loading={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()}>
              이전 대화 더 보기
            </Button>
          </div>
        ) : null}
        <p className="m-0 mb-2.5 self-center rounded-pill bg-glass-soft px-2.5 py-1 text-micro font-semibold text-fg-subtle glass-bubble">
          {dayLabel(isBot && messages[1]?.createdAt ? new Date(messages[1].createdAt) : today)}
        </p>
        {!isBot && history.isError ? (
          <p role="alert" className="m-0 self-center text-caption text-fg-muted">
            대화를 불러오지 못했어요.{' '}
            <button type="button" className="font-bold text-fg-link underline" onClick={() => void history.refetch()}>다시 시도</button>
          </p>
        ) : null}
        {messages.map((message, index) => {
          const previous = messages[index - 1];
          const firstOfRun = !previous || previous.sender !== message.sender || previous.from !== message.from || previous.fromId !== message.fromId;
          const gap = firstOfRun && index ? 'mt-2.5' : '';
          const day = startsNewDay(message, previous) && message.createdAt ? (
            <p className="m-0 mb-1 mt-4 self-center rounded-pill bg-glass-soft px-2.5 py-1 text-micro font-semibold text-fg-subtle glass-bubble">
              {dayLabel(new Date(message.createdAt))}
            </p>
          ) : null;
          // 이룸봇 방에서 새로 생긴 말풍선만 움직이며 나타난다. 첫인사와 지난 대화는 처음부터 있다.
          const arriving = isBot && index > 0 && !bot.restoredIds.has(message.id);

          if (message.sender === 'system') {
            return (
              <Fragment key={message.id}>
                {day}
                <p className={['m-0 self-center whitespace-pre-line rounded-lg bg-primary-soft px-4 py-2 text-center text-caption text-fg-brand', gap].join(' ')}>{message.text}</p>
              </Fragment>
            );
          }

          if (message.sender === 'me') {
            const justSent = isBot ? arriving : message.renderKey !== undefined && !entered.keys.has(message.renderKey);
            return (
              <Fragment key={message.renderKey ?? message.id}>
                {day}
                <MyMessageBubble message={message} className={gap} arriving={justSent} onRetry={socket?.retry} onDiscard={socket?.discard} />
              </Fragment>
            );
          }

          const bubble = (
            <Fragment key={message.id}>
              {day}
              <div className={['flex items-start gap-2', gap].join(' ')}>
                {/* 서버 메시지에는 보낸 사람 이름이 없다. 단체방에서 이름을 모르면 방 이름 대신 '참여자'로 두고 이름 줄은 숨긴다. */}
                {firstOfRun ? <Avatar name={message.from ?? (room.group ? '참여자' : room.name)} seed={message.fromId ?? room.peerId} size={32} decorative={showNames} /> : <span className="w-8 shrink-0" />}
                <div className="flex max-w-[72%] flex-col gap-1">
                  {showNames && firstOfRun && (message.from || !room.group) ? <span className="text-caption font-semibold text-fg-muted">{message.from ?? room.name}</span> : null}
                  <div className="flex scroll-mb-24 items-end gap-1.5">
                    {/* 이룸봇의 답은 기다리던 점 말풍선에서 커지며 열린다. */}
                    {arriving ? <BotAnswerReveal><OtherMessageBubble message={message} /></BotAnswerReveal> : <OtherMessageBubble
                      message={message}
                      demo={reportDemo && message.id === hintMessageId}
                      onLongPress={!isBot && onReportMessage && message.senderId ? (target, rect) => {
                        setPressed({ message: target, text: target.text, rect });
                        setMenuOpen(true);
                      } : undefined}
                    />}
                    <span className={['shrink-0 text-[10px] text-fg-subtle', arriving ? 'animate-irum-fade-in [animation-delay:320ms]' : ''].join(' ')}>{message.sentAt}</span>
                  </div>
                </div>
              </div>
              {message.id === hintMessageId ? reportHint : null}
            </Fragment>
          );
          const collapsed = room.group && message.senderId && blockedUserIds?.has(message.senderId);
          return collapsed ? <BlockedMessage key={message.id}>{bubble}</BlockedMessage> : bubble;
        })}
        {/* 동의를 확인하는 동안에는 아직 질문이 나가지 않았으므로, 내 질문이 붙은 뒤에만 보인다. */}
        {isBot && bot.answering && messages.at(-1)?.sender === 'me' ? <BotTyping room={room} /> : null}
        <div ref={endRef} className="scroll-mb-24" />
      </div>

      {partnerBlocked ? (
        <p className="sticky bottom-0 z-20 m-0 flex min-h-[66px] items-center justify-center bg-glass-bar px-5 pb-[var(--safe-area-bottom)] text-body-sm text-fg-muted [backdrop-filter:var(--glass-filter)]">차단한 사용자와는 대화할 수 없어요</p>
      ) : <form
        className="sticky bottom-0 z-20 bg-glass-bar shadow-[inset_0_1px_0_var(--color-glass-edge)] [backdrop-filter:var(--glass-filter)] [mask-image:linear-gradient(black_calc(100%-var(--safe-area-bottom)),transparent)]"
        onSubmit={send}
      >
        <div className="mx-auto flex w-full max-w-[480px] items-center gap-2 px-3 pb-[calc(12px+var(--safe-area-bottom))] pt-2.5">
          <label className="sr-only" htmlFor="chat-message">메시지</label>
          <input
            id="chat-message"
            type="text"
            enterKeyHint="send"
            autoComplete="off"
            className="h-11 min-w-0 flex-1 rounded-pill bg-glass-field px-[18px] text-input text-fg-strong glass-bubble placeholder:text-fg-subtle focus:outline-none focus:shadow-[var(--focus-ring)]"
            placeholder="메시지를 입력하세요"
            maxLength={CHAT_MESSAGE_MAX_LENGTH}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <button
            type="submit"
            aria-label="메시지 보내기"
            className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-primary text-fg-on-brand shadow-brand transition-transform duration-[var(--duration-fast)] active:scale-90 focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
          >
            <ChatIcon name="send" className="size-5" />
          </button>
        </div>
      </form>}
      {isBot && botConsent ? (
        <BottomSheet
          open={bot.consentOpen}
          title={botConsent.title}
          onClose={cancelConsent}
          footer={(
            <div className="flex flex-col gap-2">
              {bot.consentError ? <p role="alert" className="m-0 text-caption font-medium text-danger">{bot.consentError}</p> : null}
              <Button size="lg" fullWidth disabled={!consentChecked} loading={bot.agreeing} onClick={agreeConsent}>동의하고 보내기</Button>
              <Button variant="ghost" size="lg" fullWidth disabled={bot.agreeing} onClick={cancelConsent}>취소</Button>
            </div>
          )}
        >
          {botConsent.render(consentChecked, () => setConsentChecked((value) => !value))}
        </BottomSheet>
      ) : null}
      <MessageMenu
        open={menuOpen}
        pressed={pressed}
        onClose={closeMenu}
        onReport={() => {
          closeMenu();
          if (pressed) onReportMessage?.(pressed.message, room);
        }}
        onBlock={onBlockSender && pressed?.message.senderId && !blockedUserIds?.has(pressed.message.senderId) ? () => {
          closeMenu();
          onBlockSender(pressed.message, room);
        } : undefined}
      />
      <RoomMenuSheet open={roomMenuOpen} items={roomMenu} onClose={() => setRoomMenuOpen(false)} />
      <Toast open={Boolean(toast)} onDismiss={() => setToast('')}>{toast}</Toast>
    </main>
  );
}
