import type { Plugin } from 'vite';

// Android 앱 연결 파일(/.well-known/assetlinks.json)을 빌드 모드별로 만든다(ADR 0006 결정 1).
// 테스트 도메인(test.irummate.com)과 운영 도메인(www.irummate.com)이 서로 다른 인증서만 믿게 한다.
// 지문은 이 파일에서만 관리한다. public/에 assetlinks.json을 두면 모든 빌드에 그대로 복사되므로 두지 않는다.

export const ASSET_LINKS_PATH = '.well-known/assetlinks.json';
export const ANDROID_PACKAGE_NAME = 'com.irummate.app';

// SHA-256 인증서 지문. 공개해도 되는 값이다(개인 키·비밀번호가 아님).
export const ANDROID_CERT_FINGERPRINTS = {
  // 디버그 서명: 디버그 빌드(앱 연결 도메인 test.irummate.com)
  debug: 'A1:FD:34:24:00:A4:A4:A6:43:28:C0:C0:05:2B:6D:59:6A:A2:7E:E7:67:AC:BA:59:95:E5:39:E3:66:67:20:AA',
  // Play 앱 서명 키 3개: 양자 내성 하이브리드 서명이라 Play가 기기 버전에 따라 다른 서명을 확인하게 한다.
  // Play에서 설치한 출시 앱(내부·비공개 테스트, 프로덕션)이 쓴다. 셋 다 등록해야 모든 기기에서 앱 연결이 확인된다.
  // Android 16 이하: 일반 키(RSA). 빠지면 카카오 로그인 뒤 앱으로 돌아오지 못한다
  playAppSigningUpToAndroid16: 'DB:29:04:79:D9:02:82:AC:E4:97:EA:73:45:DA:A9:AB:D5:66:C0:45:C9:60:A1:60:40:E1:85:F0:58:76:44:17',
  // Android 17 이상: 하이브리드 서명의 일반 키(RSA)
  playAppSigning: '70:AB:B2:B3:FB:79:2D:5E:6B:8D:F9:46:3F:3B:14:74:75:E0:8D:DA:2B:1B:37:50:DA:3C:D8:C7:B2:85:67:68',
  // Android 17 이상: 하이브리드 서명의 양자 내성 키(ML-DSA-65)
  playAppSigningPqc: '4E:6D:19:F4:6B:4A:27:22:FA:FC:33:9F:84:DB:D5:F7:44:41:FC:72:A8:E1:19:65:29:48:CC:CA:3A:E5:2B:85',
  // 업로드 키: Play를 거치지 않고 직접 설치한 release APK로 운영 카카오 로그인 복귀를 시험할 때
  upload: 'F0:36:CF:75:6C:F4:11:2A:CF:74:0B:20:20:84:6A:7E:F2:BB:9C:CC:8D:BD:B9:1C:A5:8A:D7:DB:B2:E3:06:82',
} as const;

export type AssetLinksTarget = 'test' | 'production';
type CertRole = keyof typeof ANDROID_CERT_FINGERPRINTS;

const TRUSTED_CERTS: Record<AssetLinksTarget, readonly CertRole[]> = {
  test: ['debug'],
  production: ['playAppSigningUpToAndroid16', 'playAppSigning', 'playAppSigningPqc', 'upload'],
};

// 운영 도메인에 올라가는 빌드: 관리자 웹(www.irummate.com)과 출시 앱 빌드.
// 그 밖(npm run build의 production 모드, 개발 서버 등)은 테스트 배포(test.irummate.com) 기준이다.
const PRODUCTION_MODES = new Set(['admin-web', 'release']);

export function assetLinksTargetForMode(mode: string): AssetLinksTarget {
  return PRODUCTION_MODES.has(mode) ? 'production' : 'test';
}

export function buildAssetLinks(target: AssetLinksTarget) {
  return [
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: ANDROID_PACKAGE_NAME,
        sha256_cert_fingerprints: TRUSTED_CERTS[target].map((role) => ANDROID_CERT_FINGERPRINTS[role]),
      },
    },
  ];
}

export function renderAssetLinks(target: AssetLinksTarget): string {
  return `${JSON.stringify(buildAssetLinks(target), null, 2)}\n`;
}

// 빌드에서는 결과 폴더에 파일을 만들고, 개발 서버에서는 같은 주소로 응답한다.
export function assetLinksPlugin(mode: string): Plugin {
  const source = renderAssetLinks(assetLinksTargetForMode(mode));
  return {
    name: 'asset-links',
    configureServer(server) {
      server.middlewares.use(`/${ASSET_LINKS_PATH}`, (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(source);
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: ASSET_LINKS_PATH, source });
    },
  };
}
