import { describe, expect, it, vi } from 'vitest';

import { ProofFileError, submitProof, type SubmitProofDependencies } from './submitProof';

const png = new File(['x'], 'room.png', { type: 'image/png' });

function deps(overrides: Partial<SubmitProofDependencies> = {}) {
  const calls: string[] = [];
  const value: SubmitProofDependencies = {
    getUploadUrl: vi.fn(async () => {
      calls.push('issue');
      return { uploadUrl: 'https://s3.test/put', imageKey: 'certifications/k.png' };
    }),
    uploadImage: vi.fn(async () => void calls.push('upload')),
    requestCertification: vi.fn(async () => void calls.push('request')),
    ...overrides,
  };
  return { value, calls };
}

describe('submitProof', () => {
  it('발급 → 업로드 → 요청 순서로 실행하고 imageKey를 돌려줌', async () => {
    const { value, calls } = deps();
    await expect(submitProof(png, value)).resolves.toBe('certifications/k.png');
    expect(calls).toEqual(['issue', 'upload', 'request']);
    expect(value.getUploadUrl).toHaveBeenCalledWith('room.png', 'image/png', png.size);
    expect(value.uploadImage).toHaveBeenCalledWith('https://s3.test/put', png, 'image/png');
    expect(value.requestCertification).toHaveBeenCalledWith('certifications/k.png');
  });

  it('허용되지 않는 파일은 통신 없이 ProofFileError', async () => {
    const { value } = deps();
    const gif = new File(['x'], 'a.gif', { type: 'image/gif' });
    await expect(submitProof(gif, value)).rejects.toBeInstanceOf(ProofFileError);
    expect(value.getUploadUrl).not.toHaveBeenCalled();
  });

  it('업로드가 실패하면 인증 요청을 보내지 않음', async () => {
    const { value } = deps({ uploadImage: vi.fn(() => Promise.reject(new Error('network'))) });
    await expect(submitProof(png, value)).rejects.toThrow('network');
    expect(value.requestCertification).not.toHaveBeenCalled();
  });

  it('주소 발급이 실패하면 업로드하지 않음', async () => {
    const { value } = deps({ getUploadUrl: vi.fn(() => Promise.reject(new Error('429'))) });
    await expect(submitProof(png, value)).rejects.toThrow('429');
    expect(value.uploadImage).not.toHaveBeenCalled();
  });
});
