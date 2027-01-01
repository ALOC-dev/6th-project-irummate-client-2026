// 만 14세 이상 확인(동의안 v2.0). 로그인 때가 아니라 가입할 때 한 번 받는다(ADR 0024).
// - 신규 회원: 가입 화면에서 필수 약관과 함께 받아 가입 요청(POST /api/auth/signup)에 보낸다.
// - 확인 기록이 없는 기존 회원: 서버 가입 단계가 AGE_CONFIRMATION이면 확인 화면에서 PUT /api/users/me/age-confirmation으로 보낸다.
// 문서 버전이 바뀌면 서버의 버전과 함께 올린다.
export const AGE_DOCUMENT_VERSION = '1.0';

export interface AgeConfirmation {
  ageConfirmed: true;
  ageDocumentVersion: string;
}

export const AGE_CONFIRMATION: AgeConfirmation = { ageConfirmed: true, ageDocumentVersion: AGE_DOCUMENT_VERSION };
