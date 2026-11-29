import { useParams } from 'react-router';

import { useSession } from '@features/auth';
import { ChatRoomView } from '@features/chat';

import { PendingReviewGate } from '../PendingReviewGate';

export default function ChatRoomPage() {
  const { roomId = '' } = useParams();
  const session = useSession();
  return (
    <PendingReviewGate screenId="CH-02" name="채팅방" feature="채팅" back>
      <ChatRoomView key={roomId} myUserId={session.user?.id ?? null} />
    </PendingReviewGate>
  );
}
