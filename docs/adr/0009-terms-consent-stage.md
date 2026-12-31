# 0009. 약관 동의 단계를 서버 동의 기록으로 판정함

- 날짜: 2026-11-28
- 단계: 3단계 (가입 흐름·MY)
- 상태: 결정됨 (0004 결정 2를 대체, 2026-12-01 결정 1 수정·결정 5~7 추가)
- 결정한 사람: iaruok (인증 코드 변경이라 uukdo 승인 필요)
- 관련: 0004 결정 2(약관 동의 임시 규칙)

## 배경

0004를 정할 때는 서버에 약관 동의를 저장하는 API가 없었다. 그래서 임시 규칙을 두었다. 기본 정보를 냈으면(`detailsCompleted`) 동의한 것으로 보고, 그 전에는 이번 실행 중 동의를 눌렀는지를 메모리에만 기억했다. 이 방식에서는 기본 정보를 입력하기 전에 앱을 껐다 켜면 약관 화면이 한 번 더 나온다.

2학기 서버 `test` 브랜치에 동의 API가 생겼다(서버 커밋 `8d2122c`, 2026-11-22).

| API | 하는 일 |
| --- | --- |
| `GET /api/privacy/consents/me` | 동의 2종(`PROFILE_COLLECTION` 필수, `AI_CERT_TRAINING` 선택)의 상태·동의 버전·현재 버전 |
| `POST /api/privacy/consents/onboarding` | 가입 동의 1회 제출 |
| `PUT /api/privacy/consents/AI_CERT_TRAINING` | 선택 동의 변경 |

서버는 필수 동의(`PROFILE_COLLECTION`)가 현재 버전으로 `AGREED`가 아니면 기본 정보 제출(`POST /api/users/details`)을 403 `PROFILE_CONSENT_REQUIRED`로 거절한다. 인증 상태 응답(`GET /api/auth/status`)에는 동의 필드가 없다.

## 결정

1. **약관 단계는 서버 동의 기록으로 판정한다.** 필수 동의가 `AGREED`이고 동의한 문서 버전이 서버의 현재 버전과 같으면 동의로 본다. 서버가 기본 정보 제출 전에 확인하는 조건과 같다(`features/auth/model/requiredConsents.ts`). 필수 동의의 범위는 결정 5에서 넓혔다.
2. **동의 기록은 기본 정보를 내기 전에만 묻는다.** 앱 시작과 세션 재확인 때, 인증 상태 응답의 `detailsCompleted`가 false일 때만 `GET /api/privacy/consents/me`를 한 번 더 부른다. 기본 정보를 냈다면 서버가 이미 동의를 확인했으므로 동의로 본다. 가입을 마친 사용자는 지금처럼 요청 하나로 시작한다.
3. **메모리에 두던 동의 표시(`termsProgress`)를 지운다.** 단계 판정의 기기 입력은 소개 완료 표시(`introProgress`) 하나만 남는다.
4. 인증 상태 응답에 동의 필드를 추가해 달라는 0004의 백엔드 요청은 거둔다. 위 2번으로 충분하다.

5. **(2026-12-01) 필수 동의는 서버 응답의 `required`로 고른다.** 서버가 이용약관 동의(`TERMS_OF_SERVICE`)를 필수로 기록하고, 기본 정보 저장 전에 이용약관·개인정보 수집을 함께 확인하게 됐다(`requireRequiredConsents`). 그래서 `PROFILE_COLLECTION` 하나만 보던 판정을 `required: true`인 항목 모두로 바꾼다. 필수 항목이 새로 생겨도 클라이언트 코드는 그대로다.
6. **(2026-12-01) 동의 문서 버전은 항목마다 클라이언트 본문에 붙여 둔다**(`features/terms/config/terms.ts`의 `documentVersion`). 동의 기록은 사용자가 실제로 본 본문의 버전이어야 하므로 서버의 현재 버전을 받아 그대로 보내지 않는다. 본문을 고치면 그 항목의 버전도 올린다. 서버 버전과 다르면 서버가 409 `CONSENT_VERSION_CONFLICT`로 거절한다.
7. **(2026-12-01) 이미 가입 동의를 낸 사용자가 약관 화면에 다시 오면 필수 동의만 다시 받는다.** 가입 동의 제출(`POST /api/privacy/consents/onboarding`)은 처음 낸 내용과 다르면 409 `ONBOARDING_CONSENT_ALREADY_SUBMITTED`다. 이때 필수 항목마다 `PUT /api/privacy/consents/{type}` `{action: AGREE, documentVersion}`을 보내고 단계를 다시 판정한다. 서버는 같은 버전에 이미 동의한 항목은 기록하지 않으므로 필수 항목을 모두 보낸다. 선택 동의(AI 학습)는 처음 낸 값을 두고 MY에서 바꾼다. 철회 처리된 필수 동의는 서버가 403 `CONSENT_REQUIRES_SUPPORT`로 막고, 서버 안내(운영팀 문의)를 그대로 보여 준다.
   - 해당하는 경우: 서버가 이용약관을 기록하기 전(2026-11-28 이전)에 가입 동의를 낸 계정, 기본 정보를 내기 전에 필수 동의 문서가 개정된 계정

## 영향

- 기본 정보 입력 전에 앱을 껐다 켜도 약관 화면이 다시 나오지 않는다.
- 동의 기록 조회가 서버 오류·연결 끊김으로 실패하면 인증 상태 조회 실패와 같이 처리한다(비로그인으로 보내지 않고 다시 시도를 기다림).
- 계약 파일(`features/auth/index.ts`)과 세션 타입(`SessionUser`)은 바뀌지 않는다.
- MSW: 인증 상태 응답에 미리 보내던 `termsAgreed`를 지우고, `handlers/terms.ts`가 시나리오에 맞는 동의 기록을 준다. `?session=onboarding&stage=terms`만 미동의이고 그 뒤 단계는 필수 동의를 낸 상태다.

- (결정 5~7) MSW: `handlers/terms.ts`에 필수 동의 재동의(PUT) 핸들러와 이용약관 기록이 없는 계정 흉내(`setMswTermsRecordMissing`)를 더했다.

## 남은 것

- **기본 정보를 낸 사용자의 재동의:** 결정 2는 그대로 둔다. 필수 동의 문서가 개정돼도 기본 정보를 낸 사용자에게는 약관 화면이 다시 나오지 않는다. 서버도 필수 동의를 기본 정보 저장(`POST`·`PATCH /api/users/details`) 때만 확인하므로 앱 이용은 막히지 않는다. 다만 인증 단계에서 기본 정보를 고치면(`PATCH`) 서버가 403으로 거절한다. 문서 개정이 드물고 경우가 좁아 이번에는 다루지 않는다. 개정 공지·재동의 화면을 정할 때 다시 본다.
