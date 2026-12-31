import { describe, expect, it } from 'vitest';

import { chatSocketUrl, tokenExpiresAt } from './stompConnection';

describe('chatSocketUrl', () => {
  it.each([
    ['https://api.test.irummate.com', 'wss://api.test.irummate.com/ws/chat/websocket'],
    ['https://api.test.irummate.com/', 'wss://api.test.irummate.com/ws/chat/websocket'],
    ['http://localhost:8080', 'ws://localhost:8080/ws/chat/websocket'],
  ])('%s → %s', (apiBaseUrl, expected) => {
    expect(chatSocketUrl(apiBaseUrl)).toBe(expected);
  });

  it.each([
    ['웹: API 주소가 비면 소켓 서버로 붙는다', '', 'wss://test-api.irummate.com', 'wss://test-api.irummate.com/ws/chat/websocket'],
    ['https로 적어도 wss로 바꾼다', '', 'https://test-api.irummate.com/', 'wss://test-api.irummate.com/ws/chat/websocket'],
    ['앱: API 주소가 있으면 소켓 주소가 달라도 API 서버로 붙는다', 'https://api.irummate.com', 'wss://test-api.irummate.com', 'wss://api.irummate.com/ws/chat/websocket'],
  ])('%s', (_name, apiBaseUrl, socketUrl, expected) => {
    expect(chatSocketUrl(apiBaseUrl, socketUrl)).toBe(expected);
  });
});

// 서명은 보지 않으므로 아무 값이나 둔다. base64url(+ → -, / → _, 끝 = 없음)로 만든다.
function jwt(payload: object): string {
  const encode = (value: object) => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256' })}.${encode(payload)}.signature`;
}

describe('tokenExpiresAt', () => {
  it.each([
    ['exp(초) → ms', jwt({ sub: '1', exp: 1_798_000_000 }), 1_798_000_000_000],
    ['exp 없음', jwt({ sub: '1' }), null],
    ['JWT 모양이 아님', 'opaque-token', null],
    ['본문이 깨짐', 'a.@@@.c', null],
  ])('%s', (_name, token, expected) => {
    expect(tokenExpiresAt(token)).toBe(expected);
  });
});
