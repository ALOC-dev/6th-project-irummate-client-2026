# 0016. 채팅 실시간 연결(STOMP)

- 날짜: 2026-12-26
- 단계: 5단계 (통합·검증)
- 상태: 제안됨 (라이브러리 추가는 iaruok 합의 필요)
- 결정한 사람: uukdo
- 관련: 0002(네이티브 HTTP·WebSocket), 0003(앱 출처의 WebSocket 연결 시험), #106

## 배경

서버가 1:1 매칭 방과 모집 단체방의 실시간 채팅을 마쳤다(서버 `docs/chat-app-integration.md`, 서버 PR #50). 메시지 보내기는 REST가 없고 STOMP로만 받는다. 그동안 앱의 사람 채팅방은 "준비 중" 안내만 띄웠다.

서버 코드에서 확인한 것:

- 연결 주소는 `/ws/chat`이고 SockJS가 켜져 있다. SockJS를 켠 주소는 순수 WebSocket을 `/ws/chat/websocket`에서도 받는다. test 서버에 접속해 STOMP 1.2로 열리는 것을 확인했다.
- 인증은 CONNECT 머리의 `Authorization: Bearer 접근 토큰`이다. 토큰이 없거나 틀리면 ERROR 프레임(`WEBSOCKET_UNAUTHORIZED`)을 보내고 닫는다. 역할이 USER인 계정만 받는다.
- 구독은 `/user/queue/chat-events`(MESSAGE·READ·NOTIFICATION·SEND_ACK)와 `/user/queue/chat-errors` 두 곳뿐이다. 방별로 구독하지 않는다.
- 서버는 연결할 때 받은 토큰의 만료 시각이 지나면 그 연결로 이벤트를 보내지 않는다(`ChatSocketSessions.allowsOutbound`). 연결은 살아 있어도 조용히 아무것도 오지 않는다.
- 보내기 오류(`chat-errors`)에는 어느 전송의 오류인지(`clientMessageId`, `roomId`)가 없다.

## 결정

1. **STOMP는 `@stomp/stompjs`로 하고, SockJS 클라이언트는 넣지 않는다.** 순수 WebSocket으로 `/ws/chat/websocket`에 붙는다. 앱 WebView는 WebSocket을 그대로 쓸 수 있고(0003), SockJS의 대체 전송은 필요 없다. 서버 주소는 `VITE_API_BASE_URL`을 쓰고, 이 값이 빈 웹(테스트 배포)만 `VITE_SOCKET_URL`을 쓴다. Vercel 프록시가 WebSocket을 넘기지 못하기 때문이다(#115). 라이브러리 호출은 `features/chat/socket/stompConnection.ts`에만 둔다. `package.json`은 계약 파일이라 iaruok의 합의를 받는다.
2. **연결은 로그인한 화면 묶음 동안 하나만 둔다.** `app/providers/ChatSocketProvider.tsx`가 `CertifiedGate` 안쪽을 감싼다. 묶음을 벗어나면(로그아웃·탈퇴) 끊는다. 관리자 화면은 서버가 받지 않으므로 감싸지 않는다.
3. **토큰.** 연결할 때 메모리의 접근 토큰을 읽고, 없거나 만료 1분 전이면 `shared/api`의 `refreshAccessToken`으로 재발급한 뒤 붙는다. 만료 1분 전에는 스스로 끊고 다시 붙는다(위 "조용히 끊김" 때문). ERROR 프레임이 `WEBSOCKET_UNAUTHORIZED`면 다음 연결 때 재발급한다. 재발급이 401·403이면 통신 계층이 로그아웃시키고, 네트워크 실패면 1초부터 30초까지 늘려 가며 다시 시도한다.
4. **서버 값으로 맞추기.** 연결될 때마다(처음·재연결·앱 복귀) 방 목록·전체 안 읽은 수·불러 둔 방 메시지를 REST로 다시 받는다. 안 읽은 수는 `NOTIFICATION`의 서버 값으로만 바꾸고 받은 메시지 수로 세지 않는다. 내 `READ`(다른 기기)가 오면 안 읽은 수를 다시 받는다. 메시지는 `messageId`로 합친다.
5. **보낸 메시지.** 보낼 때 UUID(`clientMessageId`)를 만들고, `SEND_ACK`를 받을 때까지 "보내는 중"으로 보인다. 끊겨 있으면 대기로 두었다가 연결되면 같은 UUID로 다시 보낸다. 15초 안에 확인이 없거나 `chat-errors`가 오면 "전송 실패"로 두고 다시 보내기(같은 UUID)·삭제를 띄운다. `chat-errors`에는 전송 구분이 없으므로 가장 먼저 보낸 대기 메시지의 실패로 본다. 서버가 오류에 `clientMessageId`를 넣어 주면 이 추정을 없앤다(백엔드 요청).
6. **앱이 뒤로 가면 끊는다.** 그동안의 새 메시지는 푸시(FCM)가 알린다. 돌아오면 다시 붙고 4번으로 맞춘다. 네트워크가 돌아오면(`online`) 기다리지 않고 바로 붙는다.
7. **개발용 가짜 서버(MSW) 모드**는 WebSocket이 없으므로, 보낸 메시지를 확인하고 되돌려 주는 가짜 연결(`echoConnection`)을 쓴다. 저장하지 않는다.

## 남은 일

- 푸시와 겹침 막기: 앱이 앞에 있을 때 `type=CHAT_MESSAGE` 푸시의 시스템 배너를 띄우지 않는다. `shared/platform/push`가 아직 비어 있어 푸시를 붙일 때 같이 한다.
- 다른 화면에 있을 때의 인앱 배너(서버 문서의 "필요한 경우"). 디자인이 정해지면 붙인다.
- 1:1 방의 읽음 표시: 캐시에는 `isRead`를 반영하지만 화면에는 아직 그리지 않는다.
- 모집방의 차단 참여자 안내(`recruitment.hasBlockedParticipant`): 값은 방 목록에 오지만 방 상단 안내는 아직 그리지 않는다.
- Android·iOS 실기기 시험(서버 문서의 "실기기 확인 항목").
