import { afterEach, describe, expect, it } from 'vitest';

import { signupTokenStorage } from './signupToken';

afterEach(() => signupTokenStorage.clear());

describe('signupTokenStorage', () => {
  it('만료 시간 전까지만 돌려주고, 지나면 지운다', () => {
    signupTokenStorage.set('signup-1', 600, 0);

    expect(signupTokenStorage.get(599_999)).toBe('signup-1');
    expect(signupTokenStorage.get(600_000)).toBeNull();
    expect(signupTokenStorage.get(0)).toBeNull();
  });

  it('지우면 더 돌려주지 않는다', () => {
    signupTokenStorage.set('signup-1', 600);
    signupTokenStorage.clear();

    expect(signupTokenStorage.get()).toBeNull();
  });
});
