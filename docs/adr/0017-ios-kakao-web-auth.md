# 0017. iOS 카카오 로그인은 ASWebAuthenticationSession으로 콜백을 받는다

- 날짜: 2026-12-26
- 단계: 2단계 (기반)
- 상태: 결정됨 (iOS 실기기 미확인)
- 결정한 사람: uukdo
- 관련: 0008(카카오 로그인 후 앱 복귀). 이 결정은 0008 결정 1 중 iOS 부분을 바꾼다. Android는 0008 그대로다.
- 바뀜: 결정 4(Android는 바꾸지 않음)는 [0034](0034-android-kakao-auth-tab.md)로 바뀌었다. Android도 같은 플러그인 이름(`WebAuth`)으로 Chrome 인증 탭을 쓴다.

## 배경

0008의 iOS 시험은 새로 설치한 앱(카카오 로그인 기록 없음)에서 했다. 카카오 로그인 기록이 남은 iPhone에서 로그아웃 후 다시 로그인하면 실패한다.

- 카카오가 로그인 화면 없이 바로 콜백 주소(`/oauth/kakao/callback`)로 보낸다.
- 사용자 조작 없이 서버가 보낸 이동이라, 앱 안 브라우저(SFSafariViewController)가 Universal Link를 앱으로 넘기지 않는 것으로 추정한다. Apple 개발자 포럼에도 서버 리디렉션은 Universal Link를 열지 않는다는 답변이 있다.
- 콜백이 앱 안 브라우저에서 웹 페이지(`test.irummate.com`)로 열린다. state는 앱 웹뷰의 sessionStorage에만 있어서 웹 페이지에서는 대조에 실패한다.
- 웹 페이지에서 다시 로그인해도 재발급 쿠키가 앱과 공유되지 않아 앱은 비로그인으로 남는다.

## 결정

1. **iOS 17.4 이상은 ASWebAuthenticationSession으로 카카오 인증 주소를 연다.** `.https(host:path:)` 콜백으로 redirect URI를 세션이 직접 받는다. Universal Link에 기대지 않는다.
   - 네이티브 플러그인: `ios/App/App/WebAuthPlugin.swift`(jsName `WebAuth`). `AppBridgeViewController.capacitorDidLoad()`에서 등록한다. 새 npm 패키지는 쓰지 않는다.
   - `prefersEphemeralWebBrowserSession = false`: 카카오 로그인 기록을 재사용한다. 대신 로그인할 때마다 iOS가 "'이룸매이트'이(가) 로그인하기 위해 'kakao.com'을(를) 사용하려고 합니다" 안내창을 띄운다. `true`로 바꾸면 안내창은 없어지지만 매번 카카오 아이디·비밀번호를 다시 넣어야 해서 재로그인 편의를 택한다.
   - 결과는 성공(콜백 주소) / 사용자 취소(`CANCELLED`) / 미지원(`UNSUPPORTED`, 17.4 미만) / 그 밖의 실패(`FAILED`)로 나눈다.
2. **받은 콜백 주소는 웹뷰 안에서 콜백 화면으로 넘긴다.** origin과 경로가 redirect URI와 같을 때만 React Router로 `paths.kakaoCallback` + 쿼리로 바꿔 끼워 이동한다(새로 고침 없음). 다르면 실패로 처리한다. state 대조와 코드 교환은 기존 콜백 화면이 그대로 한다.
3. **iOS 17.4 미만은 앱 안 브라우저 + Universal Link(0008 방식)를 쓰되, 인증 주소에 `prompt=login`을 붙인다.** 로그인 화면을 거치게 해 사용자 조작이 생기도록 한다. 앱 최소 버전(15.0)은 그대로 둔다.
4. **Android와 웹은 바꾸지 않는다.** `prompt`도 붙이지 않는다. 받은 주소 처리(`PlatformBridge`)는 Android와 iOS 17.4 미만에서 계속 쓴다.
5. **`.https` 콜백은 도메인의 webcredentials 연결이 필요하다.**
   - `ios/App/App/App.entitlements`: `webcredentials:test.irummate.com` 추가(applinks 유지)
   - `public/.well-known/apple-app-site-association`: `webcredentials` 추가(applinks 유지)
6. 콜백 주소의 code·state는 로그에 남기지 않는다.

## 남은 확인

- [ ] 테스트 배포에 바뀐 `apple-app-site-association`이 올라간 뒤 기기에서 도메인 연결이 갱신되는지(앱 재설치로 확인)
  - Apple CDN 캐시 때문에 반영이 늦을 수 있다. 시험 중에는 `App.entitlements`를 `webcredentials:test.irummate.com?mode=developer`로 바꾸고(커밋하지 않음) iPhone 설정 > 개발자 > Associated Domains Development를 켜면 기기가 도메인에서 바로 받는다.
- [ ] iOS 실기기, 카카오 로그인 기록 있음(17.4 이상): 로그인 화면 없이 돌아와 가입 단계 화면으로 이동
- [ ] iOS 실기기 첫 로그인: 가입 단계 화면 이동, 앱을 다시 열어도 로그인 유지
- [ ] 인증 창 취소: 안내 없이 로그인 화면에 남고 다시 누를 수 있음
- [ ] iOS 17.4 미만: `prompt=login`으로 로그인 화면이 뜨고 Universal Link로 앱에 돌아옴
- [x] 운영 출시: `App.entitlements`에 `applinks:www.irummate.com`, `webcredentials:www.irummate.com` 추가. `apple-app-site-association`은 `public/.well-known`의 같은 파일을 운영 도메인에서도 내보낸다.
- [ ] 운영 출시: 2026-12-31에 확인했을 때 운영 웹은 아직 배포 전이었다(인증서 만료, 404). 운영 배포 뒤 `https://www.irummate.com/.well-known/apple-app-site-association`이 200과 JSON으로 열리는지 확인해야 한다.
- [ ] 운영 출시: 운영 웹 배포는 출시 빌드(Archive) 전에 해야 한다. 그래야 iOS 카카오 로그인이 앱으로 돌아온다.

## 영향

- 코드: `shared/platform/webAuth.ts`(어댑터), `features/auth/hooks/useKakaoLogin.ts`(iOS 분기), iOS 플러그인·등록·프로젝트 파일, 도메인 연결 파일
- 소유권: `features/auth`와 `shared/platform`은 iaruok 담당이라 iaruok의 리뷰를 받는다.
- 백엔드: 요청할 것 없음. redirect URI는 0008 그대로다.
