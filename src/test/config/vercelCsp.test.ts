// vercel.json의 보안 헤더를 확인한다.
// CSP 두 개(테스트 배포의 Report-Only, 운영 www의 차단)는 테스트 배포에서 위반이 없음을 확인한 명단이 운영에도 그대로 가야 하므로,
// 정해 둔 차이(S3 버킷, test 소켓) 말고는 같아야 한다. 검색 노출 차단은 모든 주소에 붙는다(ADR 0006 결정 6).
import { describe, expect, it } from 'vitest';

import vercelJsonText from '../../../vercel.json?raw';

type HostCondition = { type: string; value: string };
type HeaderRule = {
  source: string;
  has?: HostCondition[];
  missing?: HostCondition[];
  headers: { key: string; value: string }[];
};

const PRODUCTION_HOST = 'www.irummate.com';
const TEST_BUCKET = 'https://irummate-test-bucket.s3.ap-northeast-2.amazonaws.com';
const PRODUCTION_BUCKET = 'https://irummate-prod-certifications.s3.ap-northeast-2.amazonaws.com';
const TEST_SOCKET = 'wss://test-api.irummate.com';

const rules = (JSON.parse(vercelJsonText) as { headers: HeaderRule[] }).headers;

function findRule(headerKey: string): HeaderRule {
  const found = rules.filter((rule) => rule.headers.some((header) => header.key === headerKey));
  expect(found).toHaveLength(1);
  return found[0] as HeaderRule;
}

function policyOf(rule: HeaderRule, headerKey: string): Map<string, string[]> {
  const value = rule.headers.find((header) => header.key === headerKey)?.value ?? '';
  return new Map(
    value
      .split(';')
      .map((part) => part.trim().split(/\s+/))
      .filter((tokens) => tokens[0])
      .map(([name, ...sources]) => [name as string, sources]),
  );
}

const reportOnlyRule = findRule('Content-Security-Policy-Report-Only');
const enforceRule = findRule('Content-Security-Policy');
const testPolicy = policyOf(reportOnlyRule, 'Content-Security-Policy-Report-Only');
const productionPolicy = policyOf(enforceRule, 'Content-Security-Policy');

describe('vercel.json 보안 헤더', () => {
  it('테스트 배포에는 Report-Only만, 운영 www에는 차단 헤더만 붙는다', () => {
    expect(reportOnlyRule.source).toBe('/(.*)');
    expect(reportOnlyRule.missing).toEqual([{ type: 'host', value: PRODUCTION_HOST }]);
    expect(reportOnlyRule.has).toBeUndefined();

    expect(enforceRule.source).toBe('/(.*)');
    expect(enforceRule.has).toEqual([{ type: 'host', value: PRODUCTION_HOST }]);
    expect(enforceRule.missing).toBeUndefined();
  });

  it('두 명단은 같은 지시어를 쓴다', () => {
    expect([...testPolicy.keys()].sort()).toEqual([...productionPolicy.keys()].sort());
  });

  it('정해 둔 차이(S3 버킷, test 소켓) 말고는 두 명단이 같다', () => {
    const normalize = (sources: string[], bucket: string, extra: string[] = []) =>
      sources.filter((source) => !extra.includes(source)).map((source) => (source === bucket ? '{S3}' : source));

    for (const [name, testSources] of testPolicy) {
      const productionSources = productionPolicy.get(name) ?? [];
      expect(normalize(testSources, TEST_BUCKET, [TEST_SOCKET]), name).toEqual(
        normalize(productionSources, PRODUCTION_BUCKET),
      );
    }
  });

  it('각 배포의 S3 버킷과 소켓 주소만 들어 있다', () => {
    for (const name of ['img-src', 'connect-src']) {
      expect(testPolicy.get(name)).toContain(TEST_BUCKET);
      expect(testPolicy.get(name)).not.toContain(PRODUCTION_BUCKET);
      expect(productionPolicy.get(name)).toContain(PRODUCTION_BUCKET);
      expect(productionPolicy.get(name)).not.toContain(TEST_BUCKET);
    }
    expect(testPolicy.get('connect-src')).toContain(TEST_SOCKET);
    expect([...productionPolicy.values()].flat()).not.toContain(TEST_SOCKET);
  });

  it('기본 방어 지시어가 들어 있다', () => {
    for (const policy of [testPolicy, productionPolicy]) {
      expect(policy.get('default-src')).toEqual(["'self'"]);
      expect(policy.get('script-src')).toEqual(["'self'"]);
      expect(policy.get('style-src')).toEqual(["'self'"]);
      expect(policy.get('object-src')).toEqual(["'none'"]);
      expect(policy.get('base-uri')).toEqual(["'self'"]);
      expect(policy.get('form-action')).toEqual(["'self'"]);
      expect(policy.get('frame-ancestors')).toEqual(["'none'"]);
    }
  });

  it('검색 노출 차단(X-Robots-Tag)은 운영 www를 포함한 모든 주소에 붙는다', () => {
    const robotsRule = findRule('X-Robots-Tag');
    expect(robotsRule.source).toBe('/(.*)');
    expect(robotsRule.has).toBeUndefined();
    expect(robotsRule.missing).toBeUndefined();
    expect(robotsRule.headers).toEqual([{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]);
  });

  it('넓게 여는 값(인라인·eval·모든 출처·http)을 쓰지 않는다', () => {
    const banned = ["'unsafe-inline'", "'unsafe-eval'", '*', 'http:', 'https:'];
    for (const policy of [testPolicy, productionPolicy]) {
      const sources = [...policy.values()].flat();
      for (const value of banned) expect(sources).not.toContain(value);
      expect(sources.filter((source) => source.startsWith('http://'))).toEqual([]);
    }
  });
});
