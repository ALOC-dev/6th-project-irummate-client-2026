import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';

import { paths } from '@app/router/paths';
import { getServiceAccess, useSession } from '@features/auth';
import { BlockSheet, useBlockedUserIds, useBlockUser } from '@features/block';
import { ChatRoomView, hiddenChats, type ChatRoomSummary } from '@features/chat';
import { ReportDialog, ReportHint, useReportHint } from '@features/report';
import { FinalConfirmPanel } from '@features/roommate';
import { ContactConsentPanel, useContactConsent } from '@features/terms';

import { Toast } from '@shared/ui';

import { CertificationNotice } from '../CertificationNotice';
import { useBlockOverlay } from '../useBlockOverlay';
import { useReportOverlay } from '../useReportOverlay';
import { blockedChatPrompt } from './blockedChatPrompt';

// 매칭 방에만 최종 확정 패널을 붙인다. 끝난 방(매칭 해제)에는 띄우지 않는다(#66).
// 단, 둘 다 확정한 방은 닫혀 있어도 연락처를 계속 볼 수 있게 남긴다.
// 서버는 정지 등으로 사용자의 매칭을 정리할 때 확정된 매칭은 두고 채팅방만 모두 닫는다(MatchingService.closeAllMatchRequestsByUserId).
function renderConfirmBanner(room: ChatRoomSummary, refreshRoom: () => void) {
  if (room.category !== 'match' || !room.partnerId || !room.matchStatus) return null;
  if (room.closed && room.matchStatus !== 'FINAL_CONFIRMED') return null;
  return <ConfirmBanner room={room} partnerId={room.partnerId} matchStatus={room.matchStatus} refreshRoom={refreshRoom} />;
}

interface ConfirmBannerProps {
  room: ChatRoomSummary;
  partnerId: string;
  matchStatus: string;
  refreshRoom(): void;
}

// 최종 확정 패널(roommate)에 연락처 제공 동의(terms)를 잇는다.
function ConfirmBanner({ room, partnerId, matchStatus, refreshRoom }: ConfirmBannerProps) {
  const consent = useContactConsent(partnerId, matchStatus === 'FINAL_CONFIRMED');
  const { context } = consent;
  return (
    <FinalConfirmPanel
      partnerId={partnerId}
      partnerName={room.name}
      matchStatus={matchStatus}
      confirmedByMe={room.confirmedByMe}
      canConfirm={room.canConfirm}
      onConfirmed={refreshRoom}
      contactConsent={{
        available: context?.available ?? false,
        grant: context ? `${context.pairRef}/${context.revision}/${context.decisionId ?? ''}` : '',
        content: <ContactConsentPanel consent={consent} />,
        refresh: consent.refresh,
      }}
    />
  );
}

export default function ChatRoomPage() {
  const { roomId = '' } = useParams();
  const { user } = useSession();
  const access = getServiceAccess(user?.stage, 'matchChat');
  const { openReport, dialogProps } = useReportOverlay();
  const hint = useReportHint('chat', user?.id ?? null);
  const { openBlock, sheetProps } = useBlockOverlay();
  const blockedUserIds = useBlockedUserIds();
  const block = useBlockUser();
  const navigate = useNavigate();
  const { state } = useLocation();
  // 신고·차단 확인창이 쌓은 기록에는 이 값이 없어, 열려 있는 동안은 열기 전 값을 쓴다.
  const overlayOpen = sheetProps.open || dialogProps.open;
  const cameFromList = Boolean((state as { chatStack?: boolean } | null)?.chatStack);
  const [fromList, setFromList] = useState(cameFromList);
  if (!overlayOpen && fromList !== cameFromList) setFromList(cameFromList);
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  // 목록에서 들어왔으면 확인창과 방의 기록을 건너뛰어 돌아간다(뒤로가기로 방이 다시 열리지 않는다).
  const leaveRoom = (skipOverlay: boolean) => {
    if (fromList) void navigate(skipOverlay ? -2 : -1);
    else void navigate(paths.chats, { replace: true });
  };
  // 1:1 방의 상대를 차단했으면 목록으로 나가 방도 지울지 묻는다. 단체방에서는 그대로 머문다.
  const afterBlock = (userId: string, overlay: { open: boolean; onClose: () => void }, message: string) => {
    if (userId === partnerId) {
      hiddenChats.show(user?.id ?? '', userId);
      blockedChatPrompt.put(userId);
      leaveRoom(overlay.open);
      return;
    }
    if (overlay.open) overlay.onClose();
    setToast(message);
  };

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
        blockedUserIds={blockedUserIds}
        partnerActions={{
          onReport: (room) => {
            if (!room.partnerId) return;
            setPartnerId(room.partnerId);
            openReport({ userId: room.partnerId, sourceType: 'MATCHING_PROFILE', sourceId: room.partnerId, preview: room.name });
          },
          onBlock: (room) => {
            if (!room.partnerId) return;
            setPartnerId(room.partnerId);
            openBlock({ userId: room.partnerId, name: room.name }, { sourceType: 'MATCHING_PROFILE', sourceId: room.partnerId });
          },
          onHide: (room) => {
            if (!room.partnerId) return;
            hiddenChats.hide(user?.id ?? '', room.partnerId);
            leaveRoom(false);
          },
        }}
        onBlockSender={(message, room) => {
          if (!message.senderId) return;
          setPartnerId(room.partnerId ?? null);
          openBlock(
            { userId: message.senderId, name: message.from ?? (room.group ? undefined : room.name) },
            { sourceType: 'CHAT_MESSAGE', sourceId: message.id },
          );
        }}
        onReportMessage={(message, room) => {
          if (!message.senderId) return;
          setPartnerId(room.partnerId ?? null);
          openReport({ userId: message.senderId, sourceType: 'CHAT_MESSAGE', sourceId: message.id, preview: message.text });
        }}
      />
      <ReportDialog
        {...dialogProps}
        toastPosition="above-input"
        onBlock={dialogProps.target && !blockedUserIds?.has(dialogProps.target.userId) ? (target) => block.mutateAsync(target.userId) : undefined}
        onBlocked={(target) => afterBlock(target.userId, dialogProps, '신고하고 차단했어요')}
      />
      <BlockSheet {...sheetProps} onBlocked={(target) => afterBlock(target.userId, sheetProps, `${target.name ? `${target.name} 님을` : '이 사용자를'} 차단했어요`)} />
      <Toast open={toast !== ''} position="above-input" onDismiss={() => setToast('')}>{toast}</Toast>
    </>
  );
}
