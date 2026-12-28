// 채팅 실시간 연결(uukdo 담당). 로그인한 화면 묶음(CertifiedGate 안쪽)을 감싸서 연결을 하나만 둔다.
// 화면 묶음을 벗어나면(로그아웃 등) 연결을 끊는다. 서버는 USER 권한 계정만 받으므로 관리자 화면에는 두지 않는다.
// 개발용 가짜 서버(MSW) 모드는 서버 대신 보낸 메시지를 되돌려 주는 가짜 연결을 쓴다.
import { useMemo } from 'react';
import { Outlet } from 'react-router';

import { getAccessToken, useSession } from '@features/auth';
import { ChatSocketHost, echoConnection, stompConnection } from '@features/chat';
import { refreshAccessToken } from '@shared/api';
import { env } from '@shared/config/env';

export function ChatSocketProvider() {
  const { user } = useSession();
  const myUserId = user?.id ?? null;
  // 가짜 연결만 사용자 번호를 쓴다. 실제 연결은 한 번 만든 것을 계속 쓴다.
  const mockUserId = env.enableMocks ? myUserId : null;
  const createConnection = useMemo(
    () => (env.enableMocks
      ? echoConnection(mockUserId)
      : stompConnection({
        apiBaseUrl: env.apiBaseUrl,
        socketUrl: env.socketUrl,
        getToken: getAccessToken,
        refreshToken: refreshAccessToken,
      })),
    [mockUserId],
  );
  return (
    <ChatSocketHost createConnection={createConnection} myUserId={myUserId}>
      <Outlet />
    </ChatSocketHost>
  );
}
