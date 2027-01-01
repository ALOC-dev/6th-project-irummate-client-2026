import { useEffect, useState } from 'react';

import { useSession } from '@features/auth';
import { useBlockedUserIds } from '@features/block';
import { ChatListView, hiddenChats } from '@features/chat';

import { blockedChatPrompt } from './blockedChatPrompt';

// 열린 1:1 대화는 기숙사 인증과 상관없이 쓴다(ADR 0004 결정 5).
export default function ChatListPage() {
  const { user } = useSession();
  const userId = user?.id ?? '';
  const [hidden, setHidden] = useState(() => hiddenChats.list(userId));
  const [asking, setAsking] = useState<string | null>(null);
  useEffect(() => {
    const partnerId = blockedChatPrompt.take();
    if (partnerId) setAsking(partnerId);
  }, []);

  return (
    <ChatListView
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
