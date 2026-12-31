import { describe, expect, it } from 'vitest';

import { findPublicPolicy, PUBLIC_POLICIES } from './terms';

describe('findPublicPolicy', () => {
  it.each([
    ['tos', '서비스 이용약관'],
    ['privacy', '개인정보 처리방침'],
    ['operation', '운영정책'],
  ] as const)('%s → %s', (key, title) => {
    expect(findPublicPolicy(key)).toBe(PUBLIC_POLICIES[key]);
    expect(findPublicPolicy(key)?.title).toBe(title);
  });

  it.each(['marketing', 'aiCertTraining', '', null, undefined])('모르는 키 %s는 null', (key) => {
    expect(findPublicPolicy(key)).toBeNull();
  });
});
