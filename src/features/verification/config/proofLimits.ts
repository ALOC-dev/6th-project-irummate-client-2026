// 인증 사진 제한. 서버(S3 업로드 규칙)와 같은 값을 여기 한 곳에만 둔다.
// 검사 함수와 화면 문구가 모두 이 상수에서 나온다.
export const PROOF_ALLOWED_FORMATS = ['JPG', 'PNG', 'WEBP'] as const;

export const PROOF_MAX_MB = 5;
export const PROOF_MAX_BYTES = PROOF_MAX_MB * 1024 * 1024;

// 확장자 → 허용하는 파일 종류(MIME). 확장자와 종류가 서로 맞아야 통과한다.
export const PROOF_CONTENT_TYPES_BY_EXTENSION: Readonly<Record<string, readonly string[]>> = {
  jpg: ['image/jpeg', 'image/jpg'],
  jpeg: ['image/jpeg', 'image/jpg'],
  png: ['image/png'],
  webp: ['image/webp'],
};

// 사진 선택 창에 넘기는 accept 값
export const PROOF_ACCEPT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';

// 예: "JPG·PNG·WEBP, 최대 5MB"
export const PROOF_LIMIT_HINT = `${PROOF_ALLOWED_FORMATS.join('·')}, 최대 ${PROOF_MAX_MB}MB`;
