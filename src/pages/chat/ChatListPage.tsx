import { getServiceAccess, useSession } from '@features/auth';
import { ChatListView } from '@features/chat';

// 매칭 채팅방은 기숙사 인증을 마친 사용자만 쓴다. 방은 목록에 남기고 내용만 가린다(ADR 0004 결정 5).
export default function ChatListPage() {
  const { user } = useSession();
  const matchChatOpen = getServiceAccess(user?.stage, 'matchChat') === 'open';

  return (
    <ChatListView
      lockedPreview={(room) => (room.category === 'match' && !matchChatOpen ? '기숙사 인증 후 이용할 수 있어요' : null)}
    />
  );
}
