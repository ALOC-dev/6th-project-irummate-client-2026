import {
  PROOF_ALLOWED_FORMATS,
  PROOF_CONTENT_TYPES_BY_EXTENSION,
  PROOF_MAX_BYTES,
  PROOF_MAX_MB,
} from '../config/proofLimits';

export const PROOF_FILE_MESSAGES = {
  format: `${PROOF_ALLOWED_FORMATS.join('·')} 형식의 사진만 올릴 수 있어요.`,
  // 넘는 사진은 대부분 카메라 고해상도 모드로 찍은 것이다. 일반 모드로 다시 찍거나 용량이 작은 화면 캡처를 올리게 이끈다.
  tooLarge: `사진이 ${PROOF_MAX_MB}MB를 넘어요. 다시 촬영하거나 용량이 작은 캡처 사진을 등록해주세요.`,
  empty: '비어 있는 사진은 올릴 수 없어요.',
} as const;

// 사진을 고르는 과정 자체가 실패했을 때(앱 사진 플러그인 오류, 고른 사진 읽기 실패).
// 접근 거부처럼 다시 시도해도 같은 경우를 따로 안내할지는 iOS 시험에서 실제 모습을 본 뒤 정한다.
export const PICK_FAILED_MESSAGE = '사진을 불러오지 못했어요. 다시 시도해 주세요.';

type ProofFileReason = keyof typeof PROOF_FILE_MESSAGES;

export type ProofFileCheck =
  | { ok: true; contentType: string }
  | { ok: false; reason: ProofFileReason; message: string };

type ProofFileLike = Pick<File, 'name' | 'type' | 'size'>;

function fail(reason: ProofFileReason): ProofFileCheck {
  return { ok: false, reason, message: PROOF_FILE_MESSAGES[reason] };
}

// 확장자와 파일 종류가 서로 맞는지, 크기가 제한 안인지 업로드 전에 검사한다.
// 통과하면 서버에 알릴 contentType(소문자)을 돌려준다.
export function checkProofFile(file: ProofFileLike): ProofFileCheck {
  const extension = file.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() : undefined;
  const contentType = file.type.toLowerCase();
  const allowed = extension ? PROOF_CONTENT_TYPES_BY_EXTENSION[extension] : undefined;

  if (!allowed || !allowed.includes(contentType)) return fail('format');
  if (file.size <= 0) return fail('empty');
  if (file.size > PROOF_MAX_BYTES) return fail('tooLarge');
  return { ok: true, contentType };
}
