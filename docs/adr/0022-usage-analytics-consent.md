# 0022. 서비스 이용 기록 분석 동의(선택)를 더함

- 날짜: 2026-12-31
- 단계: 출시 준비
- 상태: 제안됨 (iaruok 합의 필요, 서버 반영 후 결정됨)
- 바뀐 것: 서버 동의안 v2.0에서 비활성이 되어 새 동의는 받지 않고 철회만 받는다(0023).
- 결정한 사람: uukdo
- 관련: 0009(약관 동의 단계 판정), 0010(가입 약관 항목)

## 배경

출시 뒤 화면 개선을 위해 사용자 행동 기록을 모으려 한다. App Store 심사 지침 5.1.1(ii)에 따라, 익명 데이터라도 사용 기록을 모으려면 동의를 받고 쉽게 철회할 수 있어야 한다. 그래서 기록 도구를 붙이기 전에 동의와 철회 수단부터 만든다.

이번에 하는 것은 동의 종류 추가, 가입 화면의 선택 항목, MY의 철회 스위치다. 기록 도구 설치, 이벤트 전송, 처리방침 본문 확정은 하지 않는다.

## 결정

1. **서버 동의 종류 `USAGE_ANALYTICS`(버전 `1.0`, 선택)를 쓴다.** 화면 이름은 "서비스 이용 기록 분석 동의"다. 기본값은 꺼짐이고, 동의하지 않아도 모든 기능을 쓸 수 있다.
2. **가입 화면은 필수 2 + 선택 2가 된다**(0010 결정 1의 필수 2 + 선택 1을 바꿈).

   | 키 | 항목 | 구분 | 서버 |
   | --- | --- | --- | --- |
   | `termsOfService` | 서비스 이용약관 | 필수 | `TERMS_OF_SERVICE` |
   | `profileCollection` | 개인정보 수집·이용 동의 | 필수 | `PROFILE_COLLECTION` |
   | `aiCertTraining` | 인증 사진 AI 학습 활용 동의 | 선택 | `AI_CERT_TRAINING` |
   | `usageAnalytics` | 서비스 이용 기록 분석 동의 | 선택 | `USAGE_ANALYTICS` |

3. **가입 동의 제출(`POST /api/privacy/consents/onboarding`)에는 넣지 않는다.** 제출이 성공하고 이 항목에 체크했을 때만 `PUT /api/privacy/consents/USAGE_ANALYTICS` `{action: AGREE, documentVersion}`을 따로 보낸다. 서버 가입 API를 바꾸지 않기 위해서다.
   - 체크하지 않았으면 보내지 않는다. 서버가 선택 동의에 `DECLINE`을 받지 않는다.
   - 이 요청이 실패해도 가입은 계속한다. 나중에 MY에서 켤 수 있다.
   - 이미 가입 동의를 낸 사용자의 재동의 흐름(409 `ONBOARDING_CONSENT_ALREADY_SUBMITTED`, 0009 결정 7)에서는 보내지 않는다.
4. **MY > 개인정보 설정에 AI 동의와 같은 모양의 스위치를 둔다.** 누르는 즉시 바뀌고 서버가 거절하면 되돌린다. 두 스위치는 동의 종류를 받는 공통 훅(`useOptionalConsent`)과 줄을 같이 쓴다.
5. **동의 판정은 `status === 'AGREED'`이면서 `documentVersion === currentDocumentVersion`일 때만 참이다.** 조회 전, 실패, 모르는 값은 모두 미동의다. 이룸봇 FAQ 동의(`features/chat/model/faqConsent.ts`)와 같은 방식이다.
6. **이용약관과 개인정보 수집 동의의 문구와 버전은 건드리지 않는다.** 버전을 올리면 서버가 기존 회원을 동의 전 단계로 판정하는데, 클라이언트는 기본 정보를 낸 회원에게 약관 화면을 다시 띄우지 않아(0009 결정 2) 이용이 막힐 수 있다.
7. **기존 회원에게 따로 묻지 않는다.** 팝업 없이 MY에서 직접 켤 수 있게만 한다.

## 기록 도구를 붙일 때 지킬 규칙

- 동의가 확인되기 전에는 수집, 저장, 전송, SDK 초기화를 모두 하지 않는다. 동의 전 이벤트를 모아 두었다가 보내지 않는다.
- 철회, 로그아웃, 계정 전환 때 바로 멈추고, 대기 중인 이벤트와 식별자를 지운다.
- 이벤트 이름과 속성은 허용 목록에 있는 것만 보낸다.
- 전화번호, 학번, 이름, 닉네임, 토큰, 채팅 내용, 모집 글 본문, 신고 사유, 설문 답변, 인증 이미지는 보내지 않는다. 채팅방 ID 같은 값이 들어간 실제 주소 대신 라우트 패턴을 쓴다.
- 화면 녹화, 입력 내용 기록, 광고 식별자(IDFA)는 쓰지 않는다.
- 동의서에 적은 항목만 모은다. 항목이 늘면 본문과 버전을 서버와 함께 올린다.

## 영향

- `features/terms`: 항목 설정(`config/terms.ts`), 동의 규칙(`model/agreement.ts`), 요청 변환(`model/consentRequest.ts`), 응답 판정(`model/consentView.ts`, `model/usageAnalyticsConsent.ts`), API(`api/termsApi.ts`), 훅(`hooks/useOptionalConsent.ts`, `hooks/useAiConsent.ts`, `hooks/useTermsAgreement.ts`), MY 시트(`components/PrivacySettingsSheet.tsx`)
- `useAiConsent`의 공개 모양과 AI 동의 판정은 그대로다(AI 동의는 지금처럼 `AGREED`만 본다).
- MSW `handlers/terms.ts`: 동의 조회에 새 종류를 더하고, 변경(PUT) 핸들러를 더했다.
- 계약 파일은 바뀌지 않는다.
- 서버: `ConsentType` 끝에 `USAGE_ANALYTICS`를 더하고, 동의 기록 테이블의 종류 제약을 모든 종류로 다시 만드는 마이그레이션을 더한다(서버 PR을 먼저 반영).

## 남은 것

- 동의서의 보유 기간: 팀 결정 필요. 지금은 자리 표시 문구다.
- 기록 도구 선택
- 개인정보 처리방침 본문: 항목, 목적, 보유 기간, 거부 방법. 외부 도구를 쓰면 처리 위탁과 국외 이전도 적는다.
- App Store Connect의 App Privacy, Google Play 데이터 보안 양식 답변
- 실제 DB의 동의 기록 종류 제약 상태: 백엔드 확인 필요
