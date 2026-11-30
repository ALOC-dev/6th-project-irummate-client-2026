import {
  PROOF_ALLOWED_FORMATS,
  PROOF_CONTENT_TYPES_BY_EXTENSION,
  PROOF_MAX_BYTES,
  PROOF_MAX_MB,
} from '../config/proofLimits';

export const PROOF_FILE_MESSAGES = {
  format: `${PROOF_ALLOWED_FORMATS.join('·')} 형식의 사진만 올릴 수 있어요.`,
  tooLarge: `사진 크기는 ${PROOF_MAX_MB}MB 이하여야 해요.`,
  empty: '비어 있는 사진은 올릴 수 없어요.',
} as const;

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
