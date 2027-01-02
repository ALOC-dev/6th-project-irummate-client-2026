import { describe, expect, it } from 'vitest';

import { kakaoOAuthState, tryClaimKakaoCallback } from './kakaoOAuthState';

describe('kakaoOAuthState', () => {
  it('만든 값은 매번 다르고 32자리 16진수다', () => {
    const first = kakaoOAuthState.issue();
    const second = kakaoOAuthState.issue();
    expect(first).toMatch(/^[0-9a-f]{32}$/);
    expect(second).not.toBe(first);
  });

  it('돌아온 값이 같으면 통과하고, 같은 값으로 다시 오면 거부한다', () => {
    const state = kakaoOAuthState.issue();
    expect(kakaoOAuthState.consume(state)).toBe(true);
    expect(kakaoOAuthState.consume(state)).toBe(false);
  });

  it.each<[string, string | null]>([
    ['다른 값', 'forged-state'],
    ['값 없음', null],
    ['빈 값', ''],
  ])('%s → 거부하되 진행 중인 로그인의 state를 보존한다', (_name, received) => {
    const state = kakaoOAuthState.issue();
    expect(kakaoOAuthState.consume(received)).toBe(false);
    expect(kakaoOAuthState.consume(state)).toBe(true);
  });

  it('로그인을 시작하지 않았으면 거부한다', () => {
    expect(kakaoOAuthState.consume('anything')).toBe(false);
  });
});

describe('tryClaimKakaoCallback', () => {
  function success(state: string) {
    return new URLSearchParams({ code: 'test-code', state });
  }

  it('같은 시도의 첫 응답만 받고 최종 검증 때 딱 한 번 소비한다', () => {
    const state = kakaoOAuthState.issue();
    expect(tryClaimKakaoCallback(success(state))).toBe(true);
    expect(tryClaimKakaoCallback(new URLSearchParams({ state, code: 'second' }))).toBe(false);
    expect(kakaoOAuthState.consume(state)).toBe(true);
    expect(kakaoOAuthState.consume(state)).toBe(false);
    expect(tryClaimKakaoCallback(success(state))).toBe(false);
  });

  it('화면 이동이 막혀 이전 응답이 소비되지 않아도 새 로그인은 받을 수 있다', () => {
    const first = kakaoOAuthState.issue();
    expect(tryClaimKakaoCallback(success(first))).toBe(true);
    const next = kakaoOAuthState.issue();
    expect(tryClaimKakaoCallback(success(first))).toBe(false);
    expect(tryClaimKakaoCallback(success(next))).toBe(true);
    expect(kakaoOAuthState.consume(first)).toBe(false);
    expect(kakaoOAuthState.consume(next)).toBe(true);
  });

  it('현재 시도의 취소 응답도 한 번만 받는다', () => {
    const state = kakaoOAuthState.issue();
    expect(tryClaimKakaoCallback(new URLSearchParams({ error: 'access_denied', state }))).toBe(true);
    expect(tryClaimKakaoCallback(success(state))).toBe(false);
    expect(kakaoOAuthState.consume(state)).toBe(true);
  });

  it.each([
    '',
    'state=old&code=c',
    'code=c',
    'state=current',
    'state=current&code=',
    'state=current&code=c&error=access_denied',
    'state=current&state=old&code=c',
    'state=current&code=c&code=d',
  ])('잘못된 응답(%s)은 현재 로그인을 선점하지 않는다', (query) => {
    window.sessionStorage.setItem('irummate.kakaoOAuthState', 'current');
    expect(tryClaimKakaoCallback(new URLSearchParams(query))).toBe(false);
    expect(tryClaimKakaoCallback(success('current'))).toBe(true);
    expect(kakaoOAuthState.consume('current')).toBe(true);
  });
});
