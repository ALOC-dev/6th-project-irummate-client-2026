import { useParams } from 'react-router';

import { paths } from '@app/router/paths';
import { getServiceAccess, useSession } from '@features/auth';
import { ChatRoomView, type ChatRoomSummary } from '@features/chat';
import { ReportDialog, ReportHint, useReportHint } from '@features/report';
import { FinalConfirmPanel } from '@features/roommate';

import { CertificationNotice } from '../CertificationNotice';
import { useReportOverlay } from '../useReportOverlay';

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
  const { user } = useSession();
  const access = getServiceAccess(user?.stage, 'matchChat');
  const { openReport, dialogProps } = useReportOverlay();
  const hint = useReportHint('chat', user?.id ?? null);

  // 매칭 채팅방만 기숙사 인증을 마친 사용자가 쓴다. 매이트 방과 이룸봇은 그대로 연다(ADR 0004 결정 5).
  const renderLocked = (room: ChatRoomSummary) =>
    room.category === 'match' && access !== 'open' ? (
      <CertificationNotice screenId="CH-02" name="채팅방" feature="매칭 채팅" access={access} back backFallback={paths.chats} />
    ) : null;

  return (
    <>
      <ChatRoomView
        key={roomId}
        myUserId={user?.id ?? null}
        renderBanner={renderConfirmBanner}
        renderLocked={renderLocked}
        reportHint={hint.visible ? <ReportHint place="chat" {...hint.hintProps} /> : null}
        reportDemo={hint.demo}
        onReportMenuClosed={hint.close}
        onReportMessage={(message) => {
          if (!message.senderId) return;
          openReport({ userId: message.senderId, sourceType: 'CHAT_MESSAGE', sourceId: message.id, preview: message.text });
        }}
      />
      <ReportDialog {...dialogProps} />
    </>
  );
}
