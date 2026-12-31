// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  assertReleaseEnv,
  findReleaseEnvProblems,
  findReleaseEnvWarnings,
  parseEnvText,
  RELEASE_ENV_FILE,
  RELEASE_REQUIRED_KEYS,
  ReleaseEnvError,
} from './releaseEnv';

// 시험용 가짜 값. 실제 운영 값이 아니다.
const RELEASE_FILE = [
  'VITE_API_BASE_URL=https://api.example.com',
  'VITE_KAKAO_CLIENT_ID=fake-release-client-id',
  'VITE_KAKAO_REDIRECT_URI=https://www.example.com/oauth/kakao/callback',
  'VITE_ENABLE_MSW=false',
].join('\n');

const MERGED_OK = {
  VITE_API_BASE_URL: 'https://api.example.com',
  VITE_KAKAO_CLIENT_ID: 'fake-release-client-id',
  VITE_KAKAO_REDIRECT_URI: 'https://www.example.com/oauth/kakao/callback',
  VITE_ENABLE_MSW: 'false',
};

describe('parseEnvText', () => {
  it.each([
    ['KEY=value', 'value'],
    ['KEY = value ', 'value'],
    ['export KEY=value', 'value'],
    ['KEY="value # not comment"', 'value # not comment'],
    ["KEY='value'", 'value'],
    ['KEY=value # comment', 'value'],
    ['KEY=', ''],
    ['KEY=""', ''],
    // 따옴표 없는 값은 Vite(dotenv)처럼 첫 #부터 버린다(실제 loadEnv 결과와 대조함).
    ['KEY= # 운영 키 채우기', ''],
    ['KEY=#value', ''],
    ['KEY=abc#def', 'abc'],
    ['KEY=https://a.example.com/path#hash', 'https://a.example.com/path'],
    ['KEY="https://a.example.com/path#hash"', 'https://a.example.com/path#hash'],
  ])('%s → %s', (line, expected) => {
    expect(parseEnvText(line).get('KEY')).toBe(expected);
  });

  it('UTF-8 BOM으로 시작하는 파일(Windows PowerShell 저장)의 첫 키도 읽음', () => {
    expect(parseEnvText('\uFEFFKEY=value').get('KEY')).toBe('value');
  });

  it('주석·빈 줄·CRLF를 건너뜀', () => {
    const values = parseEnvText('# KEY=commented\r\n\r\nOTHER=1\r\n');
    expect(values.has('KEY')).toBe(false);
    expect(values.get('OTHER')).toBe('1');
  });
});

describe('findReleaseEnvProblems', () => {
  it('출시용 파일에 필수 키가 모두 있고 MSW가 꺼져 있으면 통과', () => {
    expect(findReleaseEnvProblems({ releaseFileText: RELEASE_FILE, shellEnv: {}, merged: MERGED_OK })).toEqual([]);
  });

  it('합쳐진 VITE_ENABLE_MSW가 true면 막음(.env에서 넘어온 경우 포함)', () => {
    const problems = findReleaseEnvProblems({
      releaseFileText: RELEASE_FILE.replace('VITE_ENABLE_MSW=false', ''),
      shellEnv: {},
      merged: { ...MERGED_OK, VITE_ENABLE_MSW: 'true' },
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('VITE_ENABLE_MSW');
  });

  it('출시용 파일이 없으면 파일과 필수 키 모두를 알림', () => {
    const problems = findReleaseEnvProblems({ releaseFileText: null, shellEnv: {}, merged: MERGED_OK });
    expect(problems[0]).toContain(`${RELEASE_ENV_FILE} 파일이 없음`);
    for (const key of RELEASE_REQUIRED_KEYS) expect(problems.some((problem) => problem.startsWith(key))).toBe(true);
  });

  it.each(RELEASE_REQUIRED_KEYS)('%s가 출시용 파일에 없으면 .env 값이 합쳐져 있어도 막음', (key) => {
    const text = RELEASE_FILE.split('\n').filter((line) => !line.startsWith(`${key}=`)).join('\n');
    const problems = findReleaseEnvProblems({ releaseFileText: text, shellEnv: {}, merged: MERGED_OK });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(key);
  });

  it.each(RELEASE_REQUIRED_KEYS)('%s가 빈 값이면 막음', (key) => {
    const text = RELEASE_FILE.replace(new RegExp(`^${key}=.*$`, 'm'), `${key}=  `);
    const problems = findReleaseEnvProblems({ releaseFileText: text, shellEnv: {}, merged: MERGED_OK });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(key);
  });

  it('주석 처리된 필수 키는 없는 것으로 봄', () => {
    const text = RELEASE_FILE.replace('VITE_KAKAO_CLIENT_ID=', '# VITE_KAKAO_CLIENT_ID=');
    const problems = findReleaseEnvProblems({ releaseFileText: text, shellEnv: {}, merged: MERGED_OK });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('VITE_KAKAO_CLIENT_ID');
  });

  it('값 자리에 주석만 적은 필수 키(`KEY= # 채우기`)는 빈 값으로 보고 막음', () => {
    const text = RELEASE_FILE.replace(/^VITE_KAKAO_CLIENT_ID=.*$/m, 'VITE_KAKAO_CLIENT_ID= # 운영 키 채우기');
    const problems = findReleaseEnvProblems({
      releaseFileText: text,
      shellEnv: {},
      merged: { ...MERGED_OK, VITE_KAKAO_CLIENT_ID: '' },
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('VITE_KAKAO_CLIENT_ID');
  });

  it('파일에 값이 있어도 셸에 빈 값으로 넘기면(Vite는 셸 값을 씀) 막음', () => {
    const problems = findReleaseEnvProblems({
      releaseFileText: RELEASE_FILE,
      shellEnv: { VITE_KAKAO_CLIENT_ID: '' },
      merged: { ...MERGED_OK, VITE_KAKAO_CLIENT_ID: '' },
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('VITE_KAKAO_CLIENT_ID');
  });

  it('직접 적힌 값이 있어도 합쳐진 최종 값이 비면 막음', () => {
    const problems = findReleaseEnvProblems({
      releaseFileText: RELEASE_FILE,
      shellEnv: {},
      merged: { ...MERGED_OK, VITE_KAKAO_CLIENT_ID: '' },
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('VITE_KAKAO_CLIENT_ID');
  });

  it.each(RELEASE_REQUIRED_KEYS)('%s가 .env(test 값)와 같으면 막음', (key) => {
    const problems = findReleaseEnvProblems({
      releaseFileText: RELEASE_FILE,
      shellEnv: {},
      merged: MERGED_OK,
      baseFileText: `${key}=${MERGED_OK[key]}`,
    });
    expect(problems).toEqual([`${key}가 .env(test 값)와 같음. 운영 값을 적어야 함`]);
  });

  it('.env 값과 다르면 통과', () => {
    const baseFileText = [
      'VITE_API_BASE_URL=https://test-api.example.com',
      'VITE_KAKAO_CLIENT_ID=fake-test-client-id',
      'VITE_KAKAO_REDIRECT_URI=https://test.example.com/oauth/kakao/callback',
    ].join('\n');
    expect(findReleaseEnvProblems({ releaseFileText: RELEASE_FILE, shellEnv: {}, merged: MERGED_OK, baseFileText })).toEqual([]);
  });

  it('셸 환경 변수로 직접 넘긴 필수 키는 인정함', () => {
    const text = RELEASE_FILE.split('\n').filter((line) => !line.startsWith('VITE_API_BASE_URL=')).join('\n');
    const problems = findReleaseEnvProblems({
      releaseFileText: text,
      shellEnv: { VITE_API_BASE_URL: 'https://api.example.com' },
      merged: MERGED_OK,
    });
    expect(problems).toEqual([]);
  });

  it.each([
    ['VITE_API_BASE_URL', 'api.example.com'],
    ['VITE_API_BASE_URL', 'http://api.example.com'],
    ['VITE_KAKAO_REDIRECT_URI', '/oauth/kakao/callback'],
  ])('%s=%s 는 https 주소가 아니라 막음', (key, value) => {
    const text = RELEASE_FILE.replace(new RegExp(`^${key}=.*$`, 'm'), `${key}=${value}`);
    const problems = findReleaseEnvProblems({ releaseFileText: text, shellEnv: {}, merged: { ...MERGED_OK, [key]: value } });
    expect(problems).toEqual([`${key}가 https 주소가 아님`]);
  });

  it('알림 문구에 값을 담지 않음', () => {
    const merged = { ...MERGED_OK, VITE_API_BASE_URL: 'secret-looking-value', VITE_ENABLE_MSW: 'true' };
    const text = RELEASE_FILE.replace('https://api.example.com', 'secret-looking-value');
    const problems = findReleaseEnvProblems({ releaseFileText: text, shellEnv: {}, merged });
    expect(problems.join('\n')).not.toContain('secret-looking-value');
    expect(problems.join('\n')).not.toContain('fake-release-client-id');
  });
});

describe('findReleaseEnvWarnings', () => {
  const baseFileText = [
    'VITE_API_BASE_URL=https://test-api.example.com',
    'VITE_INQUIRY_OPENCHAT_URL=https://open.example.com/test',
    'VITE_SOCKET_URL=wss://test-api.example.com',
    'OPENAPI_URL=https://test-api.example.com/v3/api-docs',
  ].join('\n');

  it('.env에는 있고 출시용 파일·셸에 없는 선택 VITE_ 키 이름을 알림(필수 키·VITE_ 아닌 키 제외)', () => {
    const warnings = findReleaseEnvWarnings({ releaseFileText: RELEASE_FILE, shellEnv: {}, baseFileText });
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('VITE_INQUIRY_OPENCHAT_URL, VITE_SOCKET_URL');
    expect(warnings[0]).not.toContain('VITE_API_BASE_URL');
    expect(warnings[0]).not.toContain('OPENAPI_URL');
  });

  it('빈 값으로 적었거나 셸로 넘긴 키는 알리지 않음', () => {
    const text = `${RELEASE_FILE}\nVITE_INQUIRY_OPENCHAT_URL=`;
    expect(
      findReleaseEnvWarnings({ releaseFileText: text, shellEnv: { VITE_SOCKET_URL: 'wss://api.example.com' }, baseFileText }),
    ).toEqual([]);
  });

  it('알림 문구에 값을 담지 않음', () => {
    const warnings = findReleaseEnvWarnings({ releaseFileText: RELEASE_FILE, shellEnv: {}, baseFileText });
    expect(warnings.join('\n')).not.toContain('open.example.com');
  });
});

describe('assertReleaseEnv', () => {
  let dir: string | undefined;

  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
    vi.unstubAllEnvs();
  });

  function makeDir(releaseFileText?: string, baseFileText?: string): string {
    dir = mkdtempSync(join(tmpdir(), 'release-env-'));
    if (releaseFileText !== undefined) writeFileSync(join(dir, RELEASE_ENV_FILE), releaseFileText);
    if (baseFileText !== undefined) writeFileSync(join(dir, '.env'), baseFileText);
    return dir;
  }

  // 시험하는 셸에 실제 값이 있어도 영향받지 않게 필수 키를 셸에서 지운다.
  function clearShellRequiredKeys() {
    for (const key of RELEASE_REQUIRED_KEYS) vi.stubEnv(key, undefined);
  }

  it('release 모드에서 .env를 읽어 test 값과 같은 필수 키를 막음', () => {
    clearShellRequiredKeys();
    const envDir = makeDir(RELEASE_FILE, `VITE_KAKAO_CLIENT_ID=${MERGED_OK.VITE_KAKAO_CLIENT_ID}`);
    expect(() => assertReleaseEnv({ mode: 'release', envDir, merged: MERGED_OK })).toThrow(/VITE_KAKAO_CLIENT_ID가 \.env/);
  });

  it('release 모드에서 출시용 파일에 빠진 선택 키는 경고만 하고 계속함', () => {
    clearShellRequiredKeys();
    vi.stubEnv('VITE_INQUIRY_OPENCHAT_URL', undefined);
    const warn = vi.fn();
    const envDir = makeDir(RELEASE_FILE, 'VITE_INQUIRY_OPENCHAT_URL=https://open.example.com/test');
    expect(() => assertReleaseEnv({ mode: 'release', envDir, merged: MERGED_OK, warn })).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('VITE_INQUIRY_OPENCHAT_URL');
  });

  it.each(['development', 'production', 'admin-web', 'test'])('%s 모드는 검사하지 않음', (mode) => {
    expect(() => assertReleaseEnv({ mode, envDir: makeDir(), merged: { VITE_ENABLE_MSW: 'true' } })).not.toThrow();
  });

  it('release 모드에서 출시용 파일이 없으면 멈춤', () => {
    expect(() => assertReleaseEnv({ mode: 'release', envDir: makeDir(), merged: MERGED_OK })).toThrow(ReleaseEnvError);
  });

  it('release 모드에서 출시용 파일을 읽어 통과', () => {
    clearShellRequiredKeys();
    expect(() => assertReleaseEnv({ mode: 'release', envDir: makeDir(RELEASE_FILE), merged: MERGED_OK })).not.toThrow();
  });

  it('release 모드에서 MSW가 켜져 있으면 멈춤', () => {
    expect(() =>
      assertReleaseEnv({ mode: 'release', envDir: makeDir(RELEASE_FILE), merged: { ...MERGED_OK, VITE_ENABLE_MSW: 'true' } }),
    ).toThrow(/VITE_ENABLE_MSW/);
  });
});
