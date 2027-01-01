# 0024. 소셜 로그인과 가입 분리: 만 14세 확인은 가입할 때 한 번

- 날짜: 2027-01-01
- 단계: 출시 준비
- 상태: 제안됨 (iaruok 리뷰, 서버 API 대기)
- 결정한 사람: uukdo
- 관련: 0023(동의안 v2.0 로그인), 0009(약관 동의 단계 판정), 이슈 #160, #155

## 배경

0023은 카카오·Apple 로그인을 시작할 때마다 만 14세 확인을 받았다. 이 방식에는 두 가지 문제가 있다.

- 이미 확인한 기존 회원에게도 로그인할 때마다 확인을 요구한다.
- 신규 회원은 필수 약관에 동의하기 전에 계정이 생긴다.

이슈 #160은 소셜 로그인과 가입을 나누고, 만 14세 확인을 처음 가입할 때 한 번만 받기로 했다. 2027-01-01 기준으로 서버(test·main·feature/integration)에는 가입 API와 만 14세 확인 API가 아직 없다.

## 결정

1. 로그인 화면에서 만 14세 확인 체크와 버튼 잠금을 뺀다. 카카오 콜백과 Apple 로그인 요청에는 확인 값을 보내지 않는다. "로그인 전 안내 보기"는 소셜 로그인 시 안내(동의안 B)만 보인다.
2. 소셜 로그인 응답을 두 가지로 나눈다.
   - 기존 회원: `{ status: "LOGIN_SUCCESS", accessToken }`. 이전처럼 로그인을 마친다.
   - 신규 회원: `{ status: "SIGNUP_REQUIRED", signupToken, expiresIn }`. 가입 화면(`/signup`)으로 간다.
   - `status`가 없고 `accessToken`만 있으면 기존 회원으로 본다.
3. 임시 가입 토큰은 접근 토큰과 따로, 메모리에만 둔다(`model/signupToken.ts`). 아래 경우에 지운다.
   - 가입에 성공함
   - 로그인 화면으로 돌아감(가입 화면의 뒤로 가기 포함). 이때 `POST /api/auth/signup/cancel`로 서버에 취소를 알린다(Apple 연결 해제를 앞당김). 실패는 무시한다(서버가 10분 뒤 정리).
   - 만료 시간(`expiresIn`)이 지남
   - 새로 고침함
   토큰이 없거나 서버가 거절하면(400 `INVALID_SIGNUP_TOKEN`: 만료, 또는 다시 로그인해 이전 토큰이 무효가 됨) "가입 시간이 지났어요. 다시 로그인해 주세요" 안내와 함께 로그인 화면으로 간다.
4. 가입 화면은 가드 밖 공개 라우트다. 약관 화면을 다시 쓰고, 항목은 만 14세 확인 + 이용약관 + 개인정보 수집·이용(모두 필수)이다. 전체 동의에 만 14세 확인도 들어간다.
   - 가입 요청은 `POST /api/auth/signup`이다. 본문은 `signupToken`, `ageConfirmed`, `ageDocumentVersion`, `termsOfService`, `profileCollection`이다. 성공하면 `accessToken`을 받아 로그인을 마치고, 가입 단계 판정으로 다음 화면(소개)에 간다.
   - 공개 클라이언트로 보내 재발급 쿠키를 받는다. 버튼을 두 번 눌러도 한 번만 보낸다.
5. 만 14세 확인 기록이 없는 기존 회원(서버 단계 `AGE_CONFIRMATION`)은 새 가입 단계 `age`(`/onboarding/age`)에서 한 번 확인한다. `PUT /api/users/me/age-confirmation`에 `{ ageConfirmed: true, ageDocumentVersion: "1.0" }`을 보낸 뒤 세션을 다시 확인한다. 약관 재동의 흐름(`/onboarding/terms`)은 그대로 둔다.
   - 관리자는 이 단계를 거치지 않는다(단계 판정에서 관리자를 먼저 봄). 서버가 확인 전 API 차단을 일반 회원에게만 하고, 관리자 웹에는 확인 화면이 없다.
6. 요청·응답 모양은 MSW(`src/test/msw/handlers/auth.ts`)로 먼저 정했고, 서버 #77(`feature/integration`) 코드와 대조해 맞췄다. 개발 서버에서는 `?session=signup`(신규 회원)과 `?session=age`(확인 기록이 없는 기존 회원)로 볼 수 있다.

## 계약 변경 (iaruok 리뷰)

- `app/router/paths.ts`: `signup`, `onboarding.age` 추가
- `features/auth/index.ts`: `useSignup`, `useConfirmAge`, 타입 `Signup`, `SignupResult`, `SignupConsents`, `ConfirmAge` 추가. `OnboardingStage`에 `age` 추가
- `useKakaoLogin().login`과 `useAppleLogin().login`은 인자를 받지 않는다(0023의 선택 인자를 뺌). `AppleLoginResult`에 `{ status: 'signup' }`이 생겼다.

## 결과

- 서버가 가입 API를 내기 전까지는 실제 서버에서 로그인할 수 없다. 지금 서버는 확인 값이 없는 로그인을 403으로 거절한다. 서버와 같은 날 반영해야 한다.
- 원문 문구와 어긋나는 곳이 남아 있다. 서버 팀에서 바뀐 원문을 받아 고쳐야 한다.
  - 소셜 로그인 시 안내(동의안 B): "처음 로그인하면 가입을 마치기 전에도 계정이 생성되며"
  - 이용 연령 확인(동의안 A): "소셜 로그인을 시작하기 전에 만 14세 이상 여부를 확인하며"
  - 이용약관·개인정보 처리방침의 확인 시점
- 서버 팀과 정할 것
  - 가입 응답 모양. 지금은 `{ accessToken }`을 가정한다.
  - 탈퇴 후 재가입할 때 `SIGNUP_REQUIRED`를 주는지
