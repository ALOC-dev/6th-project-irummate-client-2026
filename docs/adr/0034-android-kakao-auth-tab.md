# 0034. Android 카카오 로그인은 Chrome 인증 탭으로 콜백을 받는다

- 날짜: 2027-01-02
- 단계: 출시 준비
- 상태: 제안됨 (uukdo 리뷰, Android 실기기 확인 대기)
- 결정한 사람: iaruok
- 관련: [0008](0008-kakao-app-return.md)(App Links 복귀), [0017](0017-ios-kakao-web-auth.md)(iOS 인증 세션), [0033](0033-android-kakao-callback-no-browser-close.md)(브라우저 닫기 제거·콜백 한 번만 받기)
- 바꿈: 0008 결정 1의 Android 부분과 0017 결정 4(Android는 바꾸지 않음). App Links는 대체 경로로 남는다.

## 배경

0033을 반영한 Play 내부 테스트 `1.0 (4)`를 Android 15 실기기(Galaxy S21+, Chrome 159)에서 시험했다. 첫 카카오 로그인은 약관 화면으로 갔지만, 약관 화면에서 뒤로가기 → 카카오 로그인을 다시 누르면 주소창이 있는 앱 안 브라우저 화면에 "로그인하지 못했어요" 토스트가 떴다(5번 연속).

기기 로그(`ActivityTaskManager`)에서 본 것:

| 카카오 창을 연 시각 | 앱 연결로 앱 화면이 열림 |
| --- | --- |
| 20:56:50 | 약 1초 뒤 |
| 20:56:57 | 약 0.3초 뒤 |
| 20:57:46, 20:58:04, 20:58:14 … 21:02:12 | 없음 |

- 실패한 시도에서도 카카오는 약 1초 만에 redirect URI(`https://www.irummate.com/oauth/kakao/callback`)로 보냈다. 앱 안 브라우저가 이 주소를 앱으로 넘기지 않고 웹 페이지로 열었다. 웹 페이지에는 앱이 저장한 state가 없어서 대조에 실패했다.
- 같은 웹 화면에서 사용자가 카카오 로그인을 직접 누르면 그때는 앱으로 넘어왔다. 다만 웹이 만든 state라서 앱이 무시했다(0033 결정 2가 의도대로 동작).
- 도메인 연결은 정상이었다(`pm get-app-links`: `www.irummate.com: verified`). Chrome을 강제 종료하고 새로 켜도 실패했다.
- 카카오 로그인 기록이 있으면 카카오가 로그인 화면 없이 바로 콜백으로 보낸다. Chrome은 외부 앱을 열지 정할 때 사용자 조작 여부를 본다. 사용자 조작 없는 자동 이동은 앱으로 넘기지 않을 수 있다. iOS에서 같은 현상을 겪어 0017로 바꾼 것과 같은 원인으로 본다.
- 0033은 콜백이 앱에 도착한 뒤의 경합을 고쳤다. 이번 실패는 콜백이 앱에 도착하지 않는 경우라, 0033의 수정이 실행될 기회가 없다.

## 결정

1. **Android는 Chrome 인증 탭(Auth Tab)으로 카카오 인증 주소를 연다.** 인증 탭은 지정한 https 콜백 주소(host·path)에 도착하면 그 주소를 앱에 결과로 돌려준다. 사용자 조작 여부나 App Links 전환에 기대지 않는다.
   - 네이티브 플러그인: `android/app/src/main/java/com/irummate/app/WebAuthPlugin.java`. iOS와 같은 이름(`WebAuth`)과 같은 메서드(`start({ url, callbackHost, callbackPath })`)를 쓴다. `MainActivity`에서 등록한다. 새 npm 패키지는 쓰지 않는다.
   - `androidx.browser:browser:1.9.0`(브라우저 플러그인과 같은 버전, `variables.gradle`의 `androidxBrowserVersion`)을 앱에서 직접 쓴다.
   - 결과는 Capacitor `startActivityForResult`로 받는다. 코드는 iOS와 맞춘다: 성공(콜백 주소) / `CANCELLED` / `UNSUPPORTED` / `VERIFICATION_FAILED` / `FAILED`.
   - 임시 브라우징(ephemeral)은 켜지 않는다. 카카오 로그인 기록을 재사용해서 재로그인 편의를 유지한다(0017 결정 1과 같은 선택).
2. **받은 콜백 주소 처리는 iOS와 같다.** `useKakaoLogin`의 앱 분기를 iOS·Android가 함께 쓴다. origin·경로가 redirect URI와 같을 때만 `tryClaimKakaoCallback`을 거쳐 콜백 화면으로 바꿔 끼워 이동한다. state 대조와 코드 교환은 콜백 화면이 한다(0033 결정 2·3 유지).
3. **인증 탭을 못 쓰면 앱 안 브라우저 + App Links에 `prompt=login`을 붙인다.** iOS 17.4 미만 대체 경로(0017 결정 3)와 같다. 카카오 로그인 화면을 거치게 해 사용자 조작이 생기도록 한다.
   - 미지원: 기본 브라우저가 인증 탭을 지원하지 않음(Chrome 137 미만, 다른 브라우저 등), 인증 탭을 열 수 없음.
   - 도메인 확인 실패(`VERIFICATION_FAILED`, 인증 탭이 콜백 도메인과 앱의 연결이 맞지 않다고 판단함)도 같은 대체 경로로 보낸다. 사용자가 로그인을 한 번 더 하게 되지만 로그인 자체는 막히지 않는다.
4. **도메인 확인 시간 초과(`VERIFICATION_TIMED_OUT`)는 대체 경로로 보내지 않는다.** 로그인 화면에 실패 토스트를 띄우고, 사용자가 다시 누르게 한다.
   - 디버그 빌드 시험에서 인증 탭이 연결 확인을 10초 기다리다 시간 초과로 끝난 적이 한 번 있었다(같은 시간대 Chrome 로그에 주소 찾기 실패가 반복됨). 바로 다시 누른 세 번은 1~2초 만에 성공했다.
   - 대체 경로로 보내면 카카오 로그인을 다시 해야 한다. 그 시험에서는 카카오톡 로그인 화면에 있는 동안 메모리가 부족해 앱이 종료됐다. sessionStorage의 state가 사라져 돌아온 콜백을 받지 못했다(0008 "로그인 도중 앱이 종료된 경우").
5. 콜백 주소의 code·state는 로그에 남기지 않는다.

## 확인

- 디버그 빌드 실기기(2027-01-02, Galaxy S21+·Android 15·Chrome 159, test 서버): 약관 → 뒤로가기 → 카카오 로그인 5번 중 4번은 인증 탭이 1~2초 만에 콜백을 받아 약관으로 감. 1번은 위 결정 4의 시간 초과였다(시간 초과 처리를 바꾸기 전 빌드). 결정 4를 반영한 빌드에서는 9번 모두 인증 탭이 0.2~1초 만에 콜백을 받아 약관으로 갔다. 카카오 로그인 기록이 있으면 인증 탭이 너무 빨리 닫혀 X(닫기) 시험은 하지 못했다.
- 자동 시험: 어댑터가 Android에서도 플러그인을 부름, 도메인 확인 실패는 미지원·시간 초과는 실패로 돌려줌. 로그인 화면에서 시간 초과 시 토스트를 띄우고 다시 누르면 약관까지 감. `useKakaoLogin`의 인증 창 흐름(성공·취소·이전 응답·앱 연결과의 중복·주소 불일치·실패)을 iOS·Android 모두에서 시험함. 대체 경로(앱 안 브라우저 + 앱 연결)의 중복·순서 시험은 유지함.
- Java 컴파일(`:app:compileReleaseJavaWithJavac`) 통과.
- [ ] Android 실기기(Play 내부 테스트 새 빌드): 카카오 로그인 → 약관 → 뒤로가기 → 카카오 로그인을 5번 이상 반복해도 매번 약관 화면으로 감. 주소창 화면과 실패 토스트가 나오지 않음
- [ ] Android 실기기: 인증 탭을 닫으면(뒤로가기·X) 안내 없이 로그인 화면에 남고 다시 누를 수 있음
- [ ] Android 실기기: 인증 탭이 운영 도메인(`www.irummate.com`)의 연결을 확인함(`VERIFICATION_FAILED`로 대체 경로가 열리지 않음)
- [ ] 기본 브라우저를 인증 탭 미지원 브라우저로 바꿨을 때 `prompt=login` 대체 경로로 로그인됨

## 영향

- 코드: Android 플러그인·등록·gradle 의존성, `shared/platform/webAuth.ts`(Android 허용), `features/auth/hooks/useKakaoLogin.ts`(앱 분기 통합)와 각 시험
- 공개 계약(`shared/platform/index.ts`, `features/auth/index.ts`, `package.json`)은 바뀌지 않는다.
- Android 새 빌드(versionCode 5)가 필요하다. iOS 동작은 바뀌지 않는다.
- 백엔드: 요청할 것 없음. redirect URI와 앱 연결 파일(`assetlinks.json`)은 그대로 쓴다.
