import { paths } from '@app/router/paths';
import type { PushPayload } from '@shared/platform';

// 푸시를 눌렀을 때 갈 화면(이슈 #161의 targetType 표). 대상 번호가 없거나 모르는 종류면 알림 목록으로 간다.
// 대상에 접근할 수 없으면(삭제·권한 없음) 그 화면이 안내하고, 가입을 마치지 않았으면 가드가 단계 화면으로 보낸다.
// 기숙사 인증 결과는 알림 목록에서 확인한다(결과 전용 화면이 없음).
export function pushTargetPath(payload: PushPayload): string {
  const id = payload.targetId?.trim() || null;
  switch (payload.targetType) {
    case 'CHAT_ROOM':
      return id ? paths.chatRoom(id) : paths.chats;
    case 'MATCHING':
      return paths.match;
    case 'RECRUITMENT':
      return id ? paths.matePost(id) : paths.mate;
    case 'CERTIFICATION':
    case 'NOTIFICATIONS':
    default:
      return paths.notifications;
  }
}

// 지금 보고 있는 채팅방의 새 메시지 알림인지. 채팅은 실시간 연결이 먼저 보여 주므로 중복으로 알리지 않는다.
export function isForCurrentChatRoom(payload: PushPayload, pathname: string): boolean {
  return payload.targetType === 'CHAT_ROOM' && Boolean(payload.targetId) && pathname === paths.chatRoom(payload.targetId ?? '');
}
