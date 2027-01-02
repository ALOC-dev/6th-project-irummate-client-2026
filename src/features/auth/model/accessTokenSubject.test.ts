import { describe, expect, it } from 'vitest';

import { readAccessTokenSubject } from './accessTokenSubject';

const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const jwt = (claims: unknown) => `${encode({ alg: 'HS256' })}.${encode(claims)}.signature`;

describe('readAccessTokenSubject', () => {
  it.each([
    ['subject가 있는 토큰', jwt({ sub: 'user-a', role: 'USER' }), 'user-a'],
    ['base64url 문자(-, _)가 섞인 토큰', jwt({ sub: '>>?~~' }), '>>?~~'],
    ['subject가 없는 토큰', jwt({ role: 'USER' }), null],
    ['subject가 문자열이 아닌 토큰', jwt({ sub: 12 }), null],
    ['JWT가 아닌 값', 'msw-access-token', null],
    ['payload가 JSON이 아닌 값', 'a.bm90LWpzb24.c', null],
  ])('%s', (_, token, expected) => {
    expect(readAccessTokenSubject(token)).toBe(expected);
  });
});
