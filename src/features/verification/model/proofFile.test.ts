import { describe, expect, it } from 'vitest';

import { PROOF_MAX_BYTES } from '../config/proofLimits';
import { checkProofFile, PROOF_FILE_MESSAGES as M } from './proofFile';

const file = (name: string, type: string, size = 1000) => ({ name, type, size });

describe('checkProofFile', () => {
  it.each([
    ['a.jpg', 'image/jpeg', 'image/jpeg'],
    ['a.JPEG', 'image/jpeg', 'image/jpeg'],
    ['a.jpg', 'image/jpg', 'image/jpg'],
    ['a.png', 'image/png', 'image/png'],
    ['a.webp', 'image/webp', 'image/webp'],
    ['a.PNG', 'IMAGE/PNG', 'image/png'],
  ])('%s(%s) 통과', (name, type, contentType) => {
    expect(checkProofFile(file(name, type))).toEqual({ ok: true, contentType });
  });

  it.each([
    ['gif', 'a.gif', 'image/gif'],
    ['확장자와 종류 불일치', 'a.png', 'image/jpeg'],
    ['확장자 없음', 'photo', 'image/png'],
    ['종류 없음', 'a.png', ''],
    ['pdf', 'a.pdf', 'application/pdf'],
  ])('%s는 형식 오류', (_label, name, type) => {
    expect(checkProofFile(file(name, type))).toEqual({ ok: false, reason: 'format', message: M.format });
  });

  it('크기 경계: 5MB는 통과, 1바이트 넘으면 거부', () => {
    expect(checkProofFile(file('a.png', 'image/png', PROOF_MAX_BYTES)).ok).toBe(true);
    expect(checkProofFile(file('a.png', 'image/png', PROOF_MAX_BYTES + 1))).toEqual({
      ok: false,
      reason: 'tooLarge',
      message: M.tooLarge,
    });
  });

  it('빈 파일은 거부', () => {
    expect(checkProofFile(file('a.png', 'image/png', 0))).toEqual({ ok: false, reason: 'empty', message: M.empty });
  });
});
