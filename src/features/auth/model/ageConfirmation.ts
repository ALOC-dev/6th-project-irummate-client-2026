// 만 14세 이상 확인. 서버는 카카오·Apple 로그인 요청에서만 받고(ageConfirmed, ageDocumentVersion), 없으면 403이다.
// 로그인 화면에서 확인해야 로그인을 시작할 수 있다. 문서 버전이 바뀌면 서버의 버전과 함께 올린다.
export const AGE_DOCUMENT_VERSION = '1.0';

export interface AgeConfirmation {
  ageConfirmed: true;
  ageDocumentVersion: string;
}

export const AGE_CONFIRMATION: AgeConfirmation = { ageConfirmed: true, ageDocumentVersion: AGE_DOCUMENT_VERSION };

// 로그인을 확인 없이 시작하려 할 때. 로그인 화면은 확인 전에는 버튼을 막아 두므로 정상 흐름에서는 나오지 않는다.
export class AgeConfirmationRequiredError extends Error {
  constructor() {
    super('만 14세 이상 확인이 필요합니다.');
    this.name = 'AgeConfirmationRequiredError';
  }
}
