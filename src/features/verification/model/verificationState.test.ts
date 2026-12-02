import { describe, expect, it } from 'vitest';

import { DEFAULT_REJECTION_MESSAGE, readProofStatus, rejectionMessage, toVerificationView } from './verificationState';

describe('toVerificationView', () => {
  it.each([
    ['NONE', 'submit', '인증 요청 보내기', true, false],
    ['EXPIRED', 'submit', '인증 요청 보내기', true, false],
    ['REJECTED', 'resubmit', '다시 인증 요청하기', true, true],
    ['PENDING', 'wait', '인증 확인', false, false],
    ['APPROVED', 'done', '인증 확인', false, false],
  ] as const)('%s', (status, action, buttonLabel, canUpload, showRejection) => {
    expect(toVerificationView(status)).toEqual({ action, buttonLabel, canUpload, showRejection });
  });
});

describe('readProofStatus', () => {
  it('알려진 값은 그대로, 모르는 값은 NONE', () => {
    expect(readProofStatus('PENDING')).toBe('PENDING');
    expect(readProofStatus('EXPIRED')).toBe('EXPIRED');
    expect(readProofStatus('???')).toBe('NONE');
    expect(readProofStatus(undefined)).toBe('NONE');
  });
});

describe('rejectionMessage', () => {
  it('사유가 있으면 사유, 비면 기본 문구', () => {
    expect(rejectionMessage(' 사진이 흐려요 ')).toBe('사진이 흐려요');
    expect(rejectionMessage('  ')).toBe(DEFAULT_REJECTION_MESSAGE);
    expect(rejectionMessage(null)).toBe(DEFAULT_REJECTION_MESSAGE);
  });
});
