// 출시 앱 빌드(`vite build --mode release`, npm run build:release) 전용 검사. vite.config.ts가 빌드 설정을 만들기 전에 부른다.
// release 모드는 .env를 먼저 읽고 .env.release.local로 덮어쓰므로, 출시용 파일에 빠진 키는 .env의 test 값이 조용히 들어간다.
// 그래서 합쳐진 값이 아니라 출시용 파일(또는 셸 환경 변수)에 직접 적힌 값으로 검사한다.
// 일반 빌드·관리자 웹 빌드·CI는 release 모드가 아니라 이 검사를 거치지 않는다.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const RELEASE_MODE = 'release';
export const RELEASE_ENV_FILE = '.env.release.local';

// 출시 앱이 운영 서버·운영 카카오 앱으로 동작하는 데 꼭 필요한 키. 앱 시작 검사(assertEnv)의 필수 키와 같다.
export const RELEASE_REQUIRED_KEYS = ['VITE_API_BASE_URL', 'VITE_KAKAO_CLIENT_ID', 'VITE_KAKAO_REDIRECT_URI'] as const;

// 주소여야 하는 키. 출시 앱은 https만 쓴다.
const RELEASE_HTTPS_KEYS = new Set<string>(['VITE_API_BASE_URL', 'VITE_KAKAO_REDIRECT_URI']);

// .env 형식의 글에서 키와 값을 읽는다. 키 이름과 한 줄 값만 필요하므로 여러 줄 값·변수 치환은 다루지 않는다.
// 지원: 빈 줄·# 주석, `export ` 접두어, 따옴표(' " `)로 감싼 값, 따옴표 없는 값 뒤의 ` #` 주석.
export function parseEnvText(text: string): Map<string, string> {
  const values = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([\w.-]+)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    const key = match[1] as string;
    const raw = (match[2] as string).trim();
    const quote = raw[0];
    let value: string;
    if (quote === '"' || quote === "'" || quote === '`') {
      const end = raw.indexOf(quote, 1);
      value = end === -1 ? raw.slice(1) : raw.slice(1, end);
    } else {
      value = raw.replace(/\s+#.*$/, '');
    }
    values.set(key, value.trim());
  }
  return values;
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

export interface ReleaseEnvInput {
  // .env.release.local의 내용. 파일이 없으면 null.
  releaseFileText: string | null;
  // 셸에서 직접 넘긴 환경 변수(process.env). Vite는 이 값을 파일보다 우선한다.
  shellEnv: Record<string, string | undefined>;
  // Vite가 합친 최종 값(loadEnv 결과). 실제로 빌드에 들어가는 값이다.
  merged: Record<string, string>;
}

// 출시 빌드를 막아야 하는 문제 목록. 키 이름만 담고 값은 담지 않는다(로그에 운영 값이 남지 않게).
export function findReleaseEnvProblems({ releaseFileText, shellEnv, merged }: ReleaseEnvInput): string[] {
  const problems: string[] = [];

  // 1. 가짜 서버(MSW)로 출시되지 않게 한다. 켜져 있으면 vite.config.ts가 MSW 워커를 남기고 개발 모드로 빌드한다.
  if ((merged.VITE_ENABLE_MSW ?? '').trim() === 'true') {
    problems.push(`VITE_ENABLE_MSW가 true임. 출시 앱은 가짜 서버(MSW)를 쓸 수 없음. .env 값이 넘어온 것이면 ${RELEASE_ENV_FILE}에 VITE_ENABLE_MSW=false를 적음`);
  }

  // 2. 필수 키는 출시용 파일이나 셸에 직접 있어야 한다. .env(test 값)에서 넘어온 값은 인정하지 않는다.
  if (releaseFileText === null) problems.push(`${RELEASE_ENV_FILE} 파일이 없음`);
  const fileValues = parseEnvText(releaseFileText ?? '');
  for (const key of RELEASE_REQUIRED_KEYS) {
    const direct = (shellEnv[key] ?? '').trim() || (fileValues.get(key) ?? '').trim();
    if (!direct) {
      problems.push(`${key}가 ${RELEASE_ENV_FILE}에 없음(빈 값 포함). .env의 test 값이 들어갈 수 있어 직접 적어야 함`);
      continue;
    }
    // 실제로 빌드에 들어가는 값(merged)으로 형식을 본다. 셸 값이 파일보다 우선하므로 direct와 같다.
    if (RELEASE_HTTPS_KEYS.has(key) && !isHttpsUrl((merged[key] ?? '').trim())) {
      problems.push(`${key}가 https 주소가 아님`);
    }
  }

  return problems;
}

export class ReleaseEnvError extends Error {
  readonly problems: string[];

  constructor(problems: string[]) {
    super(`출시 앱 빌드를 멈춤(--mode ${RELEASE_MODE}):\n${problems.map((problem) => `- ${problem}`).join('\n')}`);
    this.name = 'ReleaseEnvError';
    this.problems = problems;
  }
}

// vite.config.ts에서 부른다. release 모드가 아니면 아무것도 하지 않는다.
export function assertReleaseEnv(options: { mode: string; envDir: string; merged: Record<string, string> }): void {
  if (options.mode !== RELEASE_MODE) return;
  const filePath = resolve(options.envDir, RELEASE_ENV_FILE);
  const releaseFileText = existsSync(filePath) ? readFileSync(filePath, 'utf8') : null;
  const problems = findReleaseEnvProblems({ releaseFileText, shellEnv: process.env, merged: options.merged });
  if (problems.length > 0) throw new ReleaseEnvError(problems);
}
