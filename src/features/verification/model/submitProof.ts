import { checkProofFile } from './proofFile';

// 통신 함수를 인자로 받아, 네트워크 없이 순서만 시험할 수 있게 한다.
export interface SubmitProofDependencies {
  getUploadUrl(fileName: string, contentType: string, fileSize: number): Promise<{ uploadUrl: string; imageKey: string }>;
  uploadImage(uploadUrl: string, file: File, contentType: string): Promise<void>;
  requestCertification(imageKey: string): Promise<void>;
}

export class ProofFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProofFileError';
  }
}

// 검사 → 업로드 주소 발급 → 저장소로 직접 업로드 → 인증 요청. 앞 단계가 실패하면 뒤 단계는 하지 않는다.
export async function submitProof(file: File, deps: SubmitProofDependencies): Promise<string> {
  const checked = checkProofFile(file);
  if (!checked.ok) throw new ProofFileError(checked.message);

  // 서버가 이 크기를 업로드 주소에 서명한다. 업로드하는 파일과 같은 객체의 크기를 넘겨야 한다.
  const { uploadUrl, imageKey } = await deps.getUploadUrl(file.name, checked.contentType, file.size);
  await deps.uploadImage(uploadUrl, file, checked.contentType);
  await deps.requestCertification(imageKey);
  return imageKey;
}
