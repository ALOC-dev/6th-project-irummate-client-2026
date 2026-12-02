// 서버 매칭 카드 상태(MatchCardStatus 9개) → 화면 표시. 모든 화면은 이 결과만 보고 그린다.
// 서버가 새 상태를 더해도 화면이 깨지지 않게, 모르는 값은 버튼 없이 안내 문구만 보인다.

export const MATCH_CARD_STATUSES = [
  'RECOMMENDED',
  'HEART_SENT',
  'HEART_RECEIVED',
  'HEART_MATCHED',
  'REJECTED_BY_ME',
  'REJECTED_BY_OTHER',
  'CONFIRM_PENDING',
  'FINAL_CONFIRMED',
  'CLOSED',
] as const;

export type MatchCardStatus = (typeof MATCH_CARD_STATUSES)[number];

// none 추천만 됨, sent 내가 좋아함, received 나를 좋아함, matched 매칭 성사(한쪽 확정 포함),
// confirmed 룸메이트 확정, closed 더 이상 매칭할 수 없음, unknown 모르는 상태
export type Relation = 'none' | 'sent' | 'received' | 'matched' | 'confirmed' | 'closed' | 'unknown';

// 프로필의 주 버튼. heartSent는 "좋아요 보냄" 꺼진 버튼이다(좋아요 취소 API가 없음).
export type PrimaryAction = 'heart' | 'heartAndMatch' | 'heartSent' | 'startChat' | 'none';

// 프로필 하단의 거절 버튼. 둘 다 서버에는 같은 REJECT(매칭 거절)를 보낸다.
// exclude: 매칭 성사 전 "매칭 제외"(좋아요 버튼 옆)
// decline: 매칭 성사 뒤 "거절하기" 하나만(매칭 제외·좋아요 버튼 자리를 대신함). 누르면 서버가 채팅방을 닫는다.
//   최종 확정 전(한쪽만 확정 포함)에는 누구나 거절할 수 있고, 둘 다 확정한 뒤에는 흐리게 꺼서 보인다(rejectDisabled).
export type RejectAction = 'exclude' | 'decline' | null;

export interface ReactionView {
  relation: Relation;
  // 목록에서 뺄지(내가 거절함)
  hidden: boolean;
  // 필터 "내가 좋아함"·"나를 좋아함"에 들어가는지
  likedByMe: boolean;
  likedMe: boolean;
  primary: PrimaryAction;
  reject: RejectAction;
  // 거절 버튼을 흐리게 꺼서 보일지
  rejectDisabled: boolean;
  // 버튼 대신 보일 안내 문구(종료·모르는 상태)
  notice: string | null;
}

export const CLOSED_NOTICE = '더 이상 매칭할 수 없는 상대예요 (다른 분과 확정되었거나 매칭이 종료됐어요)';
// 임시 문구: 정해지면 바꾼다.
export const REJECTED_BY_OTHER_NOTICE = '상대가 매칭을 이어가지 않기로 했어요';
export const UNKNOWN_NOTICE = '지금은 매칭을 진행할 수 없는 상대예요';

const HIDDEN: ReactionView = {
  relation: 'none',
  hidden: true,
  likedByMe: false,
  likedMe: false,
  primary: 'none',
  reject: null,
  rejectDisabled: false,
  notice: null,
};

function view(
  relation: Relation,
  likedByMe: boolean,
  likedMe: boolean,
  primary: PrimaryAction,
  reject: RejectAction,
  notice: string | null = null,
): ReactionView {
  return { relation, hidden: false, likedByMe, likedMe, primary, reject, rejectDisabled: false, notice };
}

const VIEWS: Record<MatchCardStatus, ReactionView> = {
  RECOMMENDED: view('none', false, false, 'heart', 'exclude'),
  HEART_SENT: view('sent', true, false, 'heartSent', 'exclude'),
  HEART_RECEIVED: view('received', false, true, 'heartAndMatch', 'exclude'),
  HEART_MATCHED: view('matched', true, true, 'startChat', 'decline'),
  // 한쪽만 최종 확정: 화면에는 매칭 성사와 같게 보이고, 확정한 사람도 거절할 수 있다.
  CONFIRM_PENDING: view('matched', true, true, 'startChat', 'decline'),
  FINAL_CONFIRMED: { ...view('confirmed', true, true, 'startChat', 'decline'), rejectDisabled: true },
  REJECTED_BY_ME: HIDDEN,
  // 상대가 거절함: 서버가 이전 카드여도 보내 준다. 종료와 같이 동작을 모두 끄고 사유를 보인다(서버도 좋아요·거절을 409로 막음).
  REJECTED_BY_OTHER: view('closed', false, false, 'none', null, REJECTED_BY_OTHER_NOTICE),
  CLOSED: view('closed', false, false, 'none', null, CLOSED_NOTICE),
};

const UNKNOWN: ReactionView = view('unknown', false, false, 'none', null, UNKNOWN_NOTICE);

export function isMatchCardStatus(value: string): value is MatchCardStatus {
  return (MATCH_CARD_STATUSES as readonly string[]).includes(value);
}

export function toReactionView(status: string): ReactionView {
  return isMatchCardStatus(status) ? VIEWS[status] : UNKNOWN;
}
