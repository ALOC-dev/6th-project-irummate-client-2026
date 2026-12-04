import { useCallback } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';

import { paths } from '@app/router/paths';
import { useMatchChatRoomId } from '@features/chat';
import { MatchResultView } from '@features/roommate';

import { PendingReviewGate } from '../PendingReviewGate';
import { readHasOrigin, type OriginState } from './originState';

// MC-03 매칭 결과. 프로필에서 좋아요하면 프로필 기록을 이 화면으로 바꿔 온다(뒤로가면 매칭 탭).
export default function MatchResultPage() {
  const { mateId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  // 매칭 탭을 거쳐 왔으면 그 화면으로(필터 유지), 주소로 바로 열었으면 매칭 탭.
  const hasOrigin = readHasOrigin(location.state, location.key);
  const back = () => {
    if (hasOrigin) void navigate(-1);
    else void navigate(paths.match, { replace: true });
  };
  // 채팅 시작: 상대 번호로 매칭 방을 찾아 그 방으로. 목록에 아직 없으면(방금 매칭됨) 채팅 목록으로.
  const { roomId, isLoading: findingRoom } = useMatchChatRoomId(mateId);
  const startChat = () => void navigate(roomId ? paths.chatRoom(roomId) : paths.chats);
  const toProfile = useCallback(
    () => void navigate(paths.mateProfile(mateId), { replace: true, state: { hasOrigin } satisfies OriginState }),
    [navigate, mateId, hasOrigin],
  );

  return (
    <PendingReviewGate screenId="MC-03" name="매칭 결과" feature="매칭" back>
      <main className="relative isolate min-h-dvh">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] [background:var(--gradient-page)]" />
        <h2 className="sr-only">MC-03 매칭 결과</h2>
        <MatchResultView mateId={mateId} onBack={back} onStartChat={startChat} chatLoading={findingRoom} onNotResult={toProfile} />
      </main>
    </PendingReviewGate>
  );
}
