// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

import middleware, { buildProxyUrl, config, readProxyOrigin } from './middleware';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('readProxyOrigin', () => {
  it.each([
    ['https://test-api.irummate.com', 'https://test-api.irummate.com'],
    ['https://test-api.irummate.com/', 'https://test-api.irummate.com'],
    ['  https://api.irummate.com  ', 'https://api.irummate.com'],
    ['http://localhost:8080', 'http://localhost:8080'],
  ])('%j → %j', (value, expected) => {
    expect(readProxyOrigin(value)).toBe(expected);
  });

  it.each([
    ['비어 있음', undefined],
    ['빈 문자열', ''],
    ['공백만', '   '],
    ['주소 아님', 'test-api.irummate.com'],
    ['http·https 아님', 'ftp://test-api.irummate.com'],
    ['경로 포함', 'https://test-api.irummate.com/api'],
    ['쿼리 포함', 'https://test-api.irummate.com/?a=1'],
    ['해시 포함', 'https://test-api.irummate.com/#a'],
    ['계정 정보 포함', 'https://user:pass@test-api.irummate.com'],
  ])('%s이면 null', (_name, value) => {
    expect(readProxyOrigin(value)).toBeNull();
  });
});

describe('buildProxyUrl', () => {
  const origin = 'https://test-api.irummate.com';

  it.each([
    ['https://test.irummate.com/api/users/me', 'https://test-api.irummate.com/api/users/me'],
    ['https://test.irummate.com/api/auth/kakao/callback?code=abc&state=xyz', 'https://test-api.irummate.com/api/auth/kakao/callback?code=abc&state=xyz'],
    ['https://test.irummate.com/api', 'https://test-api.irummate.com/api'],
    ['https://test.irummate.com/api/a%20b', 'https://test-api.irummate.com/api/a%20b'],
  ])('%s → %s', (requestUrl, expected) => {
    expect(buildProxyUrl(origin, requestUrl).toString()).toBe(expected);
  });

  it('경로가 //로 시작해도 목적지 서버가 바뀌지 않는다', () => {
    expect(buildProxyUrl(origin, 'https://test.irummate.com//evil.example.com/api').host).toBe('test-api.irummate.com');
  });
});

describe('middleware', () => {
  it('/api 요청에만 적용된다', () => {
    expect(config.matcher).toBe('/api/:path*');
  });

  it('API_PROXY_TARGET으로 경로·쿼리를 그대로 넘긴다', () => {
    vi.stubEnv('API_PROXY_TARGET', 'https://test-api.irummate.com');

    const response = middleware(new Request('https://test.irummate.com/api/posts?page=2', { method: 'POST' }));

    expect(response.headers.get('x-middleware-rewrite')).toBe('https://test-api.irummate.com/api/posts?page=2');
  });

  it.each([
    ['없음', undefined],
    ['잘못된 값', 'not-a-url'],
  ])('API_PROXY_TARGET이 %s이면 넘기지 않고 503을 돌려준다', async (_name, value) => {
    vi.stubEnv('API_PROXY_TARGET', value);

    const response = middleware(new Request('https://test.irummate.com/api/users/me'));

    expect(response.status).toBe(503);
    expect(response.headers.get('x-middleware-rewrite')).toBeNull();
    expect(await response.text()).not.toContain('not-a-url');
  });
});
