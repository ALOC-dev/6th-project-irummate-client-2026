import { http, HttpResponse, type HttpHandler } from 'msw';

import { mockRecruitmentId } from '../fixtures/recruitmentId';
import { mswUserId } from '../fixtures/session';
import { MINUTE, serverTimeFromNow } from '../fixtures/serverTime';
import { isMswBlocked } from './block';
import { fail, ok } from './envelope';
import { getMswCardStatus } from './roommate';

// chat 핸들러.
// 서버 ChatController·FaqChatController 흉내: 방 목록·메시지(최신순, cursor보다 오래된 것)·읽음·안 읽은 수·챗봇.
// 사용자 번호는 서버처럼 암호화된 글자다. 로그인한 사용자는 세션 가짜 응답과 같은 mswUserId다.
// 메시지 보내기는 서버가 실시간 연결(STOMP)로만 받아서 흉내 내지 않는다.

export interface ServerChatRoom {
  roomId: number;
  type: 'MATCH' | 'RECRUITMENT';
  partnerId: string | null;
  partnerName: string | null;
  lastMessage: string | null;
  lastMessageTime: string | null;
  unreadCount: number;
  status: 'OPEN' | 'CLOSED';
  /** 매칭 방만 값이 있다. 매이트 방은 null */
  matchStatus: 'HEART_MATCHED' | 'CONFIRM_PENDING' | 'FINAL_CONFIRMED' | 'CLOSED' | null;
  confirmedByMe: boolean | null;
  canConfirm: boolean | null;
  recruitment: { recruitmentId: string; title: string; category: 'MEAL' | 'HOBBY' | 'GROUP_BUY' | 'OTHER'; participantCount: number } | null;
}

export interface ServerChatMessage {
  messageId: number;
  senderId: string;
  message: string;
  createdAt: string;
  isRead: boolean;
}

// 매칭 상대(지아·태린)는 roommate 가짜 응답의 매칭 카드 userId와 같게 둬서, 매칭 결과 → 채팅방 이동을 화면에서 확인할 수 있다.
const PEOPLE = { 지아: 'mate-prev-1', 태린: 'mate-prev-2', 민지: 'u-minji', 도윤: 'u-doyun' } as const;

type Line = [sender: keyof typeof PEOPLE | null, text: string, minutesAgo: number];

const LINES: Record<number, Line[]> = {
  1: [
    ['지아', '안녕하세요! 매칭돼서 반가워요', 30],
    [null, '저도요! 생활 패턴이 많이 비슷하더라고요', 27],
    ['지아', '저도 11시면 불 꺼요 :)', 26],
    ['지아', '혹시 입사 전에 한 번 만나볼래요?', 0],
  ],
  2: [
    ['민지', '다들 오늘 학식 메뉴 보셨어요? 돈까스래요', 40],
    ['도윤', '오 좋네요', 36],
    [null, '저도 갈게요!', 30],
    ['민지', '6시에 로비에서 봬요!', 10],
  ],
  3: [
    ['도윤', '1인 3,200원이에요. 입금하시면 말씀해 주세요', 26 * 60],
    [null, '방금 보냈어요!', 25 * 60 + 40],
    ['도윤', '입금 확인했어요', 25 * 60 + 38],
  ],
  4: [
    ['태린', '아침 수업이 많아서 7시쯤 일어나요', 27 * 60],
    [null, '저도 비슷해요. 알람은 진동으로 해요', 26 * 60 + 52],
    ['태린', '내일 오후에 시간 괜찮아요?', 26 * 60 + 50],
  ],
};

type RoomFields = Omit<ServerChatRoom, 'roomId' | 'lastMessage' | 'lastMessageTime' | 'unreadCount' | 'matchStatus' | 'confirmedByMe' | 'canConfirm'>
  & Partial<Pick<ServerChatRoom, 'matchStatus' | 'confirmedByMe' | 'canConfirm'>>;

function room(roomId: number, fields: RoomFields): ServerChatRoom {
  return { roomId, lastMessage: null, lastMessageTime: null, unreadCount: 0, matchStatus: null, confirmedByMe: null, canConfirm: null, ...fields };
}

export function createServerChatFixtures(now: Date = new Date()) {
  let id = 1;
  const messages = new Map<number, ServerChatMessage[]>();
  for (const [roomId, lines] of Object.entries(LINES)) {
    messages.set(Number(roomId), lines.map(([sender, text, minutesAgo]) => ({
      messageId: id++,
      senderId: sender ? PEOPLE[sender] : mswUserId,
      message: text,
      createdAt: serverTimeFromNow(-minutesAgo * MINUTE, now),
      isRead: true,
    })));
  }
  const rooms = [
    room(1, { type: 'MATCH', partnerId: PEOPLE.지아, partnerName: '지아', status: 'OPEN', matchStatus: 'HEART_MATCHED', confirmedByMe: false, canConfirm: true, recruitment: null }),
    room(2, { type: 'RECRUITMENT', partnerId: null, partnerName: null, status: 'OPEN', recruitment: { recruitmentId: mockRecruitmentId(1), title: '오늘 저녁 학식 같이 드실 분', category: 'MEAL', participantCount: 3 } }),
    room(3, { type: 'RECRUITMENT', partnerId: null, partnerName: null, status: 'OPEN', recruitment: { recruitmentId: mockRecruitmentId(2), title: '생수 2L 24병 나눠 사요', category: 'GROUP_BUY', participantCount: 5 } }),
    room(4, { type: 'MATCH', partnerId: PEOPLE.태린, partnerName: '태린', status: 'OPEN', matchStatus: 'CONFIRM_PENDING', confirmedByMe: true, canConfirm: false, recruitment: null }),
  ];
  // 방마다 내가 읽은 마지막 메시지 번호. 1번 방(1~4)은 2번까지, 2번 방(5~8)은 5번까지 읽어
  // 상대가 보낸 메시지 2개씩이 안 읽은 채로 남는다. 3·4번 방은 다 읽었다.
  const read = new Map<number, number>([[1, 2], [2, 5], [3, 999], [4, 999]]);
  return { rooms, messages, read };
}

let state: ReturnType<typeof createServerChatFixtures> | null = null;

function store() {
  state ??= createServerChatFixtures();
  return state;
}

/** 테스트마다 처음 상태로 돌린다. */
export function resetChatMock(seed?: ReturnType<typeof createServerChatFixtures>): void {
  state = seed ?? null;
  setMswFaqConsent(false);
}

export function getChatMockReadCursor(roomId: number): number {
  return store().read.get(roomId) ?? 0;
}

function unreadOf(roomId: number): number {
  const { messages, read } = store();
  const cursor = read.get(roomId) ?? 0;
  return (messages.get(roomId) ?? []).filter((message) => message.senderId !== mswUserId && message.messageId > cursor).length;
}

// 이룸봇 질문 전송 동의(FAQ_OPENAI_TRANSFER). 서버는 이 동의가 없으면 질문을 받지 않는다(403).
// 동의 조회(GET /api/privacy/consents/me)는 terms 핸들러가 이 값을 읽어 함께 돌려준다.
let faqConsentAgreed = false;
// 마지막 동의·철회 기록 번호(서버 decisionId). 기록이 없으면 null.
let faqDecisionId: number | null = null;

export function setMswFaqConsent(agreed: boolean): void {
  faqConsentAgreed = agreed;
  faqDecisionId = agreed ? 1 : null;
}

export function getMswFaqDecisionId(): number | null {
  return faqDecisionId;
}

export function getMswFaqConsent(): boolean {
  return faqConsentAgreed;
}

// 챗봇: 생활관 FAQ에서 고른 답 흉내
function faqAnswer(question: string): string {
  if (/마감|신청|기한/.test(question)) return '2학기 룸메이트 신청은 10월 6일 23:59까지예요. 매칭이 성사되면 신청서에 자동으로 등록돼요.';
  if (/매칭|추천|궁합/.test(question)) return '매일 자정에 생활 패턴이 잘 맞는 3명을 새로 추천해 드려요. MY에서 설문을 수정하면 추천이 더 정확해져요.';
  if (/세탁|점검|시설|고장/.test(question)) return '시설 문의는 생활관 행정실로 남겨 주세요. 평일 09:00–18:00에 답변해요.';
  return '아직 그 질문은 잘 모르겠어요. 생활관 행정실로 문의해 주세요.';
}

// 매칭 방의 확정 값은 가짜 매칭 서버(roommate) 카드 상태를 따른다. 패널에서 확정하면 방 정보도 바뀐다.
function withMatchState(item: ServerChatRoom): ServerChatRoom {
  if (item.type !== 'MATCH' || !item.partnerId) return item;
  if (isMswBlocked(item.partnerId) && item.matchStatus !== 'FINAL_CONFIRMED') return { ...item, matchStatus: 'CLOSED', canConfirm: false };
  const status = getMswCardStatus(item.partnerId);
  if (!status || status === item.matchStatus) return item;
  if (status === 'CONFIRM_PENDING' || status === 'FINAL_CONFIRMED') {
    return { ...item, matchStatus: status, confirmedByMe: true, canConfirm: false };
  }
  return item;
}

export const chatHandlers: HttpHandler[] = [
  http.get('*/api/chat/rooms', () => {
    const { rooms, messages } = store();
    return ok({
      rooms: rooms
        .map(withMatchState)
        .map((item) => {
          const last = (messages.get(item.roomId) ?? []).at(-1);
          return { ...item, lastMessage: last?.message ?? null, lastMessageTime: last?.createdAt ?? null, unreadCount: unreadOf(item.roomId) };
        })
        .sort((a, b) => (b.lastMessageTime ?? '').localeCompare(a.lastMessageTime ?? '')),
    });
  }),

  http.get('*/api/chat/unread-count', () => ok({
    totalUnreadCount: store().rooms.reduce((sum, item) => sum + unreadOf(item.roomId), 0),
  })),

  http.get('*/api/chat/rooms/:roomId/messages', ({ params, request }) => {
    const roomId = Number(params.roomId);
    const list = store().messages.get(roomId);
    if (!list) return fail(403, 'CHAT_ROOM_ACCESS_DENIED', '채팅방에 참여하지 않았습니다.');
    const url = new URL(request.url);
    const size = Number(url.searchParams.get('size') ?? 30);
    const cursor = url.searchParams.get('cursor');
    if (size < 1 || size > 100) return fail(400, 'INVALID_INPUT', '잘못된 요청입니다.');
    const older = [...list].reverse().filter((message) => !cursor || message.messageId < Number(cursor));
    return ok({ messages: older.slice(0, size), hasNext: older.length > size });
  }),

  http.patch('*/api/chat/rooms/:roomId/read', async ({ params, request }) => {
    const roomId = Number(params.roomId);
    const { lastReadMessageId } = (await request.json()) as { lastReadMessageId?: number };
    if (!store().messages.has(roomId)) return fail(403, 'CHAT_ROOM_ACCESS_DENIED', '채팅방에 참여하지 않았습니다.');
    if (isMswBlocked(store().rooms.find((item) => item.roomId === roomId)?.partnerId)) return fail(403, 'USER_BLOCKED', '해당 사용자와의 상호작용이 제한되어 있습니다.');
    if (!lastReadMessageId || lastReadMessageId < 1) return fail(400, 'INVALID_INPUT', '잘못된 요청입니다.');
    store().read.set(roomId, Math.max(store().read.get(roomId) ?? 0, lastReadMessageId));
    return ok({ success: true });
  }),

  // 서버 규칙: AGREE는 현재 안내문 버전(1.0)이어야 하고(다르면 409), WITHDRAW는 언제든 된다. 성공 204.
  http.put('*/api/privacy/consents/FAQ_OPENAI_TRANSFER', async ({ request }) => {
    const { action, documentVersion, expectedDecisionId } = (await request.json()) as {
      action?: string;
      documentVersion?: string;
      expectedDecisionId?: number | null;
    };
    if (action === 'WITHDRAW') {
      if (faqConsentAgreed) faqDecisionId = (faqDecisionId ?? 0) + 1;
      faqConsentAgreed = false;
      return new HttpResponse(null, { status: 204 });
    }
    if (action !== 'AGREE') return fail(400, 'INVALID_INPUT', '입력값이 유효하지 않습니다.');
    if (documentVersion !== '1.0') return fail(409, 'CONSENT_VERSION_CONFLICT', '현재 동의서를 다시 확인해 주세요.');
    if (!faqConsentAgreed && (expectedDecisionId ?? null) !== faqDecisionId) {
      return fail(409, 'CONSENT_STATE_CHANGED', '동의 상태가 변경됐습니다. 다시 확인해 주세요.');
    }
    faqConsentAgreed = true;
    faqDecisionId = (faqDecisionId ?? 0) + 1;
    return new HttpResponse(null, { status: 204 });
  }),

  http.post('*/api/chatbot/ask', async ({ request }) => {
    if (!faqConsentAgreed) {
      return fail(403, 'FAQ_OPENAI_TRANSFER_CONSENT_REQUIRED', 'FAQ 질문을 OpenAI에 전송하려면 동의가 필요합니다.');
    }
    const { question } = (await request.json()) as { question?: string };
    if (!question?.trim()) return fail(400, 'INVALID_INPUT', '질문을 입력해 주세요.');
    return ok({ answer: faqAnswer(question) });
  }),
];
