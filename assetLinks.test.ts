// @vitest-environment node
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  ANDROID_CERT_FINGERPRINTS,
  ANDROID_PACKAGE_NAME,
  ASSET_LINKS_PATH,
  assetLinksTargetForMode,
  buildAssetLinks,
  renderAssetLinks,
} from './assetLinks';

const { debug, playAppSigningUpToAndroid16, playAppSigning, playAppSigningPqc, upload } = ANDROID_CERT_FINGERPRINTS;
const playAppSigningKeys = [playAppSigningUpToAndroid16, playAppSigning, playAppSigningPqc] as const;

describe('assetLinksTargetForMode', () => {
  it.each([
    // [빌드 모드, 쓰는 명령, 기대 대상]
    ['production', 'npm run build (테스트 배포)', 'test'],
    ['development', 'npm run dev', 'test'],
    ['admin-web', 'npm run build:admin-web (운영 웹)', 'production'],
    ['release', 'npm run build:release (출시 앱)', 'production'],
  ] as const)('%s 모드(%s)는 %s 인증서 구성을 쓴다', (mode, _command, expected) => {
    expect(assetLinksTargetForMode(mode)).toBe(expected);
  });
});

describe('buildAssetLinks', () => {
  it.each([
    // [대상, 믿는 지문, 믿지 않는 지문]
    ['test', [debug], [...playAppSigningKeys, upload]],
    ['production', [...playAppSigningKeys, upload], [debug]],
  ] as const)('%s 도메인은 정해진 인증서만 믿는다', (target, trusted, untrusted) => {
    const [statement] = buildAssetLinks(target);
    const fingerprints = statement?.target.sha256_cert_fingerprints ?? [];

    expect(fingerprints).toEqual(trusted);
    for (const fingerprint of untrusted) {
      expect(fingerprints).not.toContain(fingerprint);
    }
  });

  it('앱 ID와 관계는 두 도메인이 같다', () => {
    for (const target of ['test', 'production'] as const) {
      expect(buildAssetLinks(target)).toEqual([
        {
          relation: ['delegate_permission/common.handle_all_urls'],
          target: {
            namespace: 'android_app',
            package_name: ANDROID_PACKAGE_NAME,
            sha256_cert_fingerprints: expect.any(Array),
          },
        },
      ]);
    }
  });

  it('지문은 SHA-256 형식(대문자 16진수 32바이트, 콜론 구분)이다', () => {
    for (const fingerprint of Object.values(ANDROID_CERT_FINGERPRINTS)) {
      expect(fingerprint).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
    }
  });
});

describe('renderAssetLinks', () => {
  it('JSON으로 다시 읽으면 buildAssetLinks와 같다', () => {
    expect(JSON.parse(renderAssetLinks('production'))).toEqual(buildAssetLinks('production'));
  });
});

describe('public 폴더', () => {
  it('assetlinks.json을 두지 않는다(두면 모든 빌드에 같은 지문이 복사됨)', () => {
    expect(existsSync(resolve(process.cwd(), 'public', ASSET_LINKS_PATH))).toBe(false);
  });

  it('iOS 앱 연결 파일은 그대로 둔다', () => {
    expect(existsSync(resolve(process.cwd(), 'public/.well-known/apple-app-site-association'))).toBe(true);
  });
});
