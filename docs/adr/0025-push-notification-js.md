# 0025. 기기 푸시 알림: JS 쪽 먼저, 네이티브 플러그인은 Firebase 설정 뒤

- 날짜: 2027-01-01
- 단계: 출시 준비
- 상태: 제안됨 (iaruok 리뷰)
- 결정한 사람: uukdo
- 관련: 이슈 #161, 서버 PushDeviceController, `docs/chat-app-integration.md`(서버)

## 배경

서버에는 FCM 발송, 기기 토큰 API(`PUT`·`DELETE /api/push-tokens/{installationId}`), 알림 수신 설정이 있다. 앱의 `shared/platform/push.ts`는 아무것도 하지 않는 자리 표시였다.

네이티브 연결에는 아래가 필요하다. 지금은 아무것도 없다.
- 새 패키지(package.json 계약 파일)
- Firebase 설정 파일(`google-services.json`, `GoogleService-Info.plist`)
- APNs 키
- Xcode Push Notifications Capability

## 결정

1. 앱이 할 일은 features/notification과 app에 먼저 만들고, 기기와 닿는 부분은 `push.ts` 한 파일에 모은다. 플러그인을 붙일 때 이 파일만 바꾸면 된다. 지금은 모든 기기에서 권한이 `denied`라 아무것도 등록하지 않는다.
2. `push` 어댑터에 `checkPermission`, `onTokenRefresh`, `openSettings`를 더하고, `PushPayload`에 `targetType`을 더한다(선택 필드).
3. 설치 번호는 앱 설치 단위 UUID다. 기기 저장소(localStorage)에 둔다.
4. 권한은 가입을 마쳐 앱 본 화면을 쓸 수 있게 된 뒤 한 번만 묻는다(기기 표시로 중복 방지). 거절해도 앱은 그대로 쓴다.
5. 등록 시점은 아래와 같다.
   - 가입을 마친 상태가 됐을 때
   - 앱에 돌아왔을 때
   - FCM 토큰이 바뀌었을 때
   같은 토큰은 다시 보내지 않는다. 연결 끊김·서버 오류는 두 번 더 시도하고, 그래도 실패하면 다음 복귀 때 맞춘다.
6. 해제 시점은 아래와 같다.
   - 로그아웃: 접근 토큰을 지우기 전에 해제한다(최대 3초 기다림).
   - 기기 설정에서 알림을 끔: 다음 복귀 때 해제한다.
   - 탈퇴: 서버가 지우므로 이 기기가 기억한 값만 비운다.
   다른 계정으로 로그인하면 같은 설치 번호로 다시 등록해 서버가 새 계정에 묶는다.
7. 알림을 누르면 `targetType`에 따라 화면을 옮긴다.

   | targetType | 화면 |
   |---|---|
   | `CHAT_ROOM` | 채팅방 |
   | `MATCHING` | 매칭 |
   | `RECRUITMENT` | 모집글 |
   | `CERTIFICATION`, `NOTIFICATIONS`, 그 밖 | 알림 목록 |

   앱이 꺼져 있었으면 로그인 상태가 복구된 뒤에 옮긴다.
8. 앱을 보고 있을 때 알림이 오면 알림 목록과 안 읽은 개수를 다시 받는다. 보고 있는 채팅방의 메시지는 건너뛴다(실시간 연결이 먼저 보여 줌). 화면 안 띠 알림은 시안이 나오면 더한다.
9. 알림 설정 화면은 실제 기기 권한을 읽고, 앱에 돌아오면 다시 읽는다. "설정으로 이동"은 `push.openSettings()`를 부르고, 열지 못하면 지금처럼 "준비 중"을 보인다.

## 계약 변경 (iaruok 리뷰)

- `shared/platform/index.ts`: 타입 `PushPermission` 추가. `push`에 메서드 3개, `PushPayload`에 `targetType?` 추가

## 남은 일 (uukdo, 네이티브)

- `@capacitor-firebase/messaging` 추가(iOS에서도 FCM 토큰을 줌. `@capacitor/push-notifications`는 iOS에서 APNs 토큰을 주므로 쓰지 않음)
- Firebase 설정 파일 두 개 넣기(저장소에 올릴지 팀과 정함), Android 알림 권한(13 이상), iOS Push Capability·APNs 키·Background Modes
- `push.ts`를 플러그인으로 채우기, 실기기로 앱 상태별(보는 중·백그라운드·종료) 수신과 누름 이동 확인
