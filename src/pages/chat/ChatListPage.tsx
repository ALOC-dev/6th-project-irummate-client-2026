import { useEffect, useState } from 'react';

import { getServiceAccess, useSession } from '@features/auth';
import { useBlockedUserIds } from '@features/block';
import { ChatListView, hiddenChats } from '@features/chat';

import { blockedChatPrompt } from './blockedChatPrompt';

// 매칭 채팅방은 기숙사 인증을 마친 사용자만 쓴다. 방은 목록에 남기고 내용만 가린다(ADR 0004 결정 5).
export default function ChatListPage() {
  const { user } = useSession();
  const matchChatOpen = getServiceAccess(user?.stage, 'matchChat') === 'open';
  const userId = user?.id ?? '';
  const [hidden, setHidden] = useState(() => hiddenChats.list(userId));
  const [asking, setAsking] = useState<string | null>(null);
  useEffect(() => {
    const partnerId = blockedChatPrompt.take();
    if (partnerId) setAsking(partnerId);
  }, []);

  return (
    <ChatListView
      lockedPreview={(room) => (room.category === 'match' && !matchChatOpen ? '기숙사 인증 후 이용할 수 있어요' : null)}
      blockedUserIds={useBlockedUserIds()}
      hiddenPartnerIds={hidden}
      askHidePartnerId={asking}
      onAnswerHide={(partnerId, hide) => {
        setAsking(null);
        if (!hide) return;
        hiddenChats.hide(userId, partnerId);
        setHidden(hiddenChats.list(userId));
      }}
    />
  );
}
