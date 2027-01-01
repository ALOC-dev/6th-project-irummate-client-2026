/// <reference types="vitest/config" />
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import tsconfigPaths from 'vite-tsconfig-paths';

import { assetLinksPlugin } from './assetLinks';
import { assertReleaseEnv } from './releaseEnv';

// MSW 워커(public/mockServiceWorker.js)는 로컬 개발과 명시적으로 켠 검수용 빌드에서만 쓴다.
// Vite는 public/을 빌드 폴더에 그대로 복사하므로, 일반 빌드가 끝나면 이 파일만 지운다.
function dropMswWorker(): Plugin {
  let outDir = '';
  return {
    name: 'drop-msw-worker',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      rmSync(resolve(outDir, 'mockServiceWorker.js'), { force: true });
    },
  };
}

// 빌드 대상은 mode로 고른다: `--mode admin-web`이면 관리자 웹, 그 외는 앱.
// 값은 VITE_BUILD_TARGET으로 넘기고, 코드에서는 shared/config/env.ts에서만 읽는다.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // 출시 앱 빌드(--mode release)는 가짜 서버(MSW)와 test 값으로 나가지 않게 여기서 먼저 멈춘다(releaseEnv.ts).
  assertReleaseEnv({ mode, envDir: process.cwd(), merged: env });
  const buildTarget = mode === 'admin-web' ? 'admin-web' : 'app';
  const proxyTarget = env.VITE_API_PROXY_TARGET;
  const enableMsw = env.VITE_ENABLE_MSW === 'true';

  return {
    plugins: [
      react(),
      tailwindcss(),
      tsconfigPaths(),
      // 앱 연결 파일의 인증서 지문을 테스트·운영 도메인별로 나눈다(assetLinks.ts, ADR 0006 결정 1)
      assetLinksPlugin(mode),
      ...(enableMsw ? [] : [dropMswWorker()]),
    ],
    define: {
      // env.ts의 개발 전용 안전장치는 유지하되, 검수용 빌드만 명시적으로 개발 환경처럼 취급한다.
      ...(enableMsw ? { 'import.meta.env.DEV': JSON.stringify(true) } : {}),
      'import.meta.env.VITE_BUILD_TARGET': JSON.stringify(buildTarget),
    },
    server: {
      port: 5173,
      // 1학기 Vercel 리라이트와 같은 방식: /api를 같은 출처로 받아 백엔드로 넘긴다.
      proxy: proxyTarget ? { '/api': { target: proxyTarget, changeOrigin: true } } : undefined,
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      // middleware.test.ts: 저장소 루트의 Vercel 미들웨어 테스트, releaseEnv.test.ts: 출시 앱 빌드 검사 테스트,
      // assetLinks.test.ts: 빌드 모드별 앱 연결 파일 테스트
      include: ['src/**/*.test.{ts,tsx}', 'middleware.test.ts', 'releaseEnv.test.ts', 'assetLinks.test.ts'],
      restoreMocks: true,
      // 시험 하나의 제한 시간. 찾기 기본 대기(3초, src/test/setup.ts)와 시험 안의 5초 대기가 들어가도록 기본(5초)보다 넉넉히 둔다.
      testTimeout: 10_000,
    },
  };
});
