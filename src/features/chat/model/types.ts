import type { components } from '@shared/api/generated/schema';

export type ChatCategory = 'all' | 'bot' | 'match' | 'mate' | 'admin';
export type ChatRoomCategory = Exclude<ChatCategory, 'all'>;
export type ChatMessageSender = 'me' | 'other' | 'system';
export type ChatRoomIcon = 'bot' | 'building' | 'dollar' | 'gamepad' | 'shield' | 'utensils';
/** 매칭 방의 매칭 단계. 서버 매칭 카드 상태(MatchCardStatus)와 같은 값이다. */
export type ChatMatchStatus = NonNullable<components['schemas']['ChatRoomResponseDto']['matchStatus']>;

export interface ChatRoomSummary {
  id: string;
  name: string;
  category: ChatRoomCategory;
  subtitle: string;
  lastAt: string;
  unread: number;
  icon?: ChatRoomIcon;
  pinned?: boolean;
  group?: boolean;
  /** 1:1 방 상대의 사람 번호. 프로필 색을 정한다. */
  peerId?: number;
  /** 서버가 준 마지막 메시지 미리보기 */
  lastMessage?: string;
  /** 끝난 방(매칭 해제·모집 종료). 메시지를 보낼 수 없다. */
  closed?: boolean;
  /** 매칭 방 상대의 사용자 번호(서버가 준 암호화 글자 그대로). 매칭 카드의 userId와 같은 값이다. */
  partnerId?: string;
  /** 매칭 방의 매칭 단계 */
  matchStatus?: ChatMatchStatus;
  /** 매칭 방에서 내가 최종 확정을 눌렀는지 */
  confirmedByMe?: boolean;
  /** 매칭 방에서 지금 최종 확정을 누를 수 있는지 */
  canConfirm?: boolean;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  sender: ChatMessageSender;
  text: string;
  sentAt: string;
  /** ISO 시각. 이룸봇 대화에만 있고 날짜 구분에 쓴다. */
  createdAt?: string;
  from?: string;
  /** 보낸 사람의 사용자 번호(서버가 준 암호화 글자). 남의 메시지에만 있고 신고에 쓴다. */
  senderId?: string;
  /** 보낸 사람의 사람 번호. 프로필 색을 정한다. */
  fromId?: number;
  /**
   * 화면에서 같은 말풍선으로 이어 그릴 값. 이 기기에서 보낸 메시지에만 있다.
   * 서버 확인을 받아 번호가 바뀌어도 말풍선을 새로 만들지 않아, 올라오던 움직임이 끊기지 않는다.
   */
  renderKey?: string;
  /** 아직 서버 확인(SEND_ACK)을 받지 못한 내 메시지. sending: 보내는 중, failed: 실패(다시 보낼 수 있음) */
  status?: 'sending' | 'failed';
  /** 실패 안내 문구 */
  failure?: string;
  /** 대기 메시지의 clientMessageId. 다시 보내기·삭제에 쓴다. */
  pendingId?: string;
}
