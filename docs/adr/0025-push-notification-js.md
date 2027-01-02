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
9. 알림 설정 화면은 실제 기기 권한을 읽고, 앱에 돌아오면 다시 읽는다. "설정으로 이동"은 `push.openSettings()`를 부르고, 열지 못하면 휴대폰 설정에서 직접 열라고 안내한다.

## 계약 변경 (iaruok 리뷰)

- `shared/platform/index.ts`: 타입 `PushPermission` 추가. `push`에 메서드 3개, `PushPayload`에 `targetType?` 추가

## 네이티브 연결 (2027-01-01 추가)

- `@capacitor-firebase/messaging@^8.7.0`(Capacitor 8용)을 넣었다. iOS에서도 FCM 토큰을 준다.
- `push.ts`는 패키지의 JS 진입점을 불러오지 않고 `registerPlugin('FirebaseMessaging')`로 네이티브만 연결한다. 패키지의 웹 구현은 firebase 웹 SDK(선택 의존성)를 요구해 빌드가 깨지고, 웹은 푸시를 쓰지 않는다. 타입만 패키지에서 가져온다.
- Firebase 프로젝트는 운영용 하나(`irummate`)다. test 서버에는 FCM 키가 없어 앱 안 알림 목록만 되고 푸시는 보내지 않는다(서버 박종혁, server#79). 앱 설정 파일은 이 하나로 test·운영 빌드에 같이 쓴다.
- 설정 파일(`android/app/google-services.json`, `ios/App/App/GoogleService-Info.plist`)은 저장소에 올린다. 앱 안에 그대로 들어가는 공개 식별값이라 비밀이 아니고, 없으면 다른 사람이 앱을 빌드할 수 없다. 저장소가 공개이므로 Google Cloud 콘솔에서 API 키 사용처를 이 앱(패키지·번들 ID)으로 제한한다.
- APNs 키는 서버 팀이 Firebase에 이미 올렸다.
- 앱을 보고 있을 때 온 푸시는 iOS도 시스템 배너를 띄우지 않는다(`capacitor.config.ts`의 `FirebaseMessaging.presentationOptions: []`, Android 기본 동작과 같음). 권한 요청에는 영향이 없다(플러그인이 알림·배지·소리를 늘 요청).
- iOS: `aps-environment` 권한(development, 배포 서명 때 Xcode가 production으로 바꿈), Background Modes의 remote-notification, `AppDelegate`에서 APNs 등록 결과를 플러그인에 넘김.
- FCM 자동 초기화를 껐다(Android `firebase_messaging_auto_init_enabled`, iOS `FirebaseMessagingAutoInitEnabled`). 알림을 허용하기 전에는 메시징 토큰을 만들지 않고, 허용한 뒤 `push.getToken()`이 받는다(이슈 #163).
- 기기 알림 설정 화면 열기(`push.openSettings`)는 앱 안에 둔 작은 플러그인 `AppSettings`(iOS `AppSettingsPlugin.swift`, Android `AppSettingsPlugin.java`)가 한다. 화면 하나를 여는 일이라 패키지를 더하지 않았다. iOS 16·Android 8보다 낮으면 이 앱의 설정 화면을 연다(2027-01-02 추가).

## 선택형 신청과 해제 (이슈 #163, 2027-01-01 추가)

- 가입을 마친 뒤 홈에서 기기 알림 안내(`PushOptInSheet`)를 한 번 보인다. "알림 받기"를 골라야 OS 권한을 묻고 FCM 토큰을 받는다. "나중에"와 닫기는 같은 뜻이고, 알림 설정에서 언제든 켤 수 있다. 앞에서 정한 "가입 뒤 권한을 바로 묻기"를 대신한다.
- 선택은 기기 저장소(`irummate.pushOptIn`)에 둔다. "이 기기에서 받기"라 계정이 아니라 기기를 따르고, 로그아웃해도 남는다.
- 해제하면 서버 등록을 지우고 FCM 토큰을 지운다. 실패하면 표시를 남겨 앱에 돌아오거나 다시 켤 때 이어서 한다. 서버의 일시 중단·분류별 설정은 건드리지 않는다.
- 등록과 해제는 한 줄로 세운다. 해제 뒤에 늦게 끝난 등록이 기기를 다시 묶지 않게 한다.
- `PUSH_TRANSFER` 동의 API는 부르지 않는다.

## 남은 일 (uukdo, 네이티브)

- Android 알림 아이콘(흰색 실루엣, 없으면 앱 아이콘이 흰 사각형으로 보임)
- Google Cloud 콘솔에서 두 API 키 사용처 제한
- 처리방침에 FCM·APNs 처리위탁·국외이전 문구 넣기. 법률 문안이라 팀이 정한 원문을 받아야 한다. **운영 출시 전에 필요하다**
- iOS는 플러그인이 앱을 켤 때 `registerForRemoteNotifications()`를 불러, 신청 전에도 APNs에 등록된다. 플러그인을 고치거나 바꿔야 막을 수 있다
- 플러그인의 `getToken()`은 FCM 자동 초기화를 다시 켠다. 그래서 한 번 신청했다가 해제하면 Firebase가 토큰을 새로 만들 수 있다. 앱은 그 토큰을 서버에 등록하지 않아 푸시는 오지 않는다
- 실기기로 앱 상태별(보는 중·백그라운드·종료) 수신과 누름 이동 확인
