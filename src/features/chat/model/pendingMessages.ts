// 서버 확인(SEND_ACK)을 기다리는 내 메시지. 확인을 받으면 방 메시지 캐시로 옮기고 여기서 지운다.
// 실패하면 남겨 두고 같은 clientMessageId로 다시 보낼 수 있다(서버가 중복 저장하지 않는다).

export interface PendingMessage {
  clientMessageId: string;
  roomId: number;
  text: string;
  /** 처음 보낸 시각(ISO). 확인 뒤 캐시에 넣을 때 서버 메시지가 오기 전까지 이 시각을 쓴다. */
  createdAt: string;
  status: 'sending' | 'failed';
  failure?: string;
}

export type PendingAction =
  | { type: 'add'; message: PendingMessage }
  | { type: 'remove'; clientMessageId: string }
  | { type: 'retry'; clientMessageId: string }
  | { type: 'fail'; clientMessageId: string; failure: string }
  /** 어느 전송의 오류인지 서버가 알려 주지 않는 경우: 가장 먼저 보낸, 아직 보내는 중인 메시지를 실패로 둔다. */
  | { type: 'failOldest'; failure: string };

export function pendingReducer(state: PendingMessage[], action: PendingAction): PendingMessage[] {
  switch (action.type) {
    case 'add':
      return [...state, action.message];
    case 'remove':
      return state.filter((item) => item.clientMessageId !== action.clientMessageId);
    case 'retry':
      return state.map((item) => {
        if (item.clientMessageId !== action.clientMessageId) return item;
        const { failure: _failure, ...rest } = item;
        return { ...rest, status: 'sending' };
      });
    case 'fail':
      return state.map((item) =>
        item.clientMessageId === action.clientMessageId && item.status === 'sending'
          ? { ...item, status: 'failed', failure: action.failure }
          : item);
    case 'failOldest': {
      const oldest = state.find((item) => item.status === 'sending');
      if (!oldest) return state;
      return pendingReducer(state, { type: 'fail', clientMessageId: oldest.clientMessageId, failure: action.failure });
    }
    default:
      return state;
  }
}
