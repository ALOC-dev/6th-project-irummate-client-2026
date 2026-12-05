import { useParams } from 'react-router';

import { useSession } from '@features/auth';
import { ChatRoomView, type ChatRoomSummary } from '@features/chat';
import { FinalConfirmPanel } from '@features/roommate';

import { PendingReviewGate } from '../PendingReviewGate';

// 매칭 방에만 최종 확정 패널을 붙인다. 끝난 방(매칭 해제)에는 띄우지 않는다(#66).
// 단, 둘 다 확정한 방은 닫혀 있어도 연락처를 계속 볼 수 있게 남긴다.
// 서버는 정지 등으로 사용자의 매칭을 정리할 때 확정된 매칭은 두고 채팅방만 모두 닫는다(MatchingService.closeAllMatchRequestsByUserId).
function renderConfirmBanner(room: ChatRoomSummary, refreshRoom: () => void) {
  if (room.category !== 'match' || !room.partnerId || !room.matchStatus) return null;
  if (room.closed && room.matchStatus !== 'FINAL_CONFIRMED') return null;
  return (
    <FinalConfirmPanel
      partnerId={room.partnerId}
      partnerName={room.name}
      matchStatus={room.matchStatus}
      confirmedByMe={room.confirmedByMe}
      canConfirm={room.canConfirm}
      onConfirmed={refreshRoom}
    />
  );
}

export default function ChatRoomPage() {
  const { roomId = '' } = useParams();
  const session = useSession();
  return (
    <PendingReviewGate screenId="CH-02" name="채팅방" feature="채팅" back>
      <ChatRoomView key={roomId} myUserId={session.user?.id ?? null} renderBanner={renderConfirmBanner} />
    </PendingReviewGate>
  );
}
