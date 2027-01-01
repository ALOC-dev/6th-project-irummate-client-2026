import { isAppError } from '@shared/api';
import { push, runtime } from '@shared/platform';

import { registerPushDevice, unregisterPushDevice } from '../api/pushDeviceApi';
import { getInstallationId } from './installationId';

// 이 기기의 푸시 등록 상태. 같은 토큰을 다시 보내지 않으려고 이번 실행에서 마지막으로 등록한 토큰을 기억한다.
let registeredToken: string | null = null;

const RETRY_DELAYS_MS = [1000, 3000];
const UNREGISTER_TIMEOUT_MS = 3000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// 연결 끊김·서버 오류만 다시 시도한다. 401·403 등은 다시 보내도 같다.
function isRetryable(error: unknown): boolean {
  return isAppError(error) && (error.kind === 'network' || error.kind === 'server');
}

async function registerWithRetry(installationId: string, token: string, platform: 'ANDROID' | 'IOS'): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await registerPushDevice(installationId, { token, platform });
      return;
    } catch (error) {
      const delay = RETRY_DELAYS_MS[attempt];
      if (delay === undefined || !isRetryable(error)) throw error;
      await sleep(delay);
    }
  }
}

function devicePlatform(): 'ANDROID' | 'IOS' | null {
  const platform = runtime.platform();
  if (platform === 'android') return 'ANDROID';
  if (platform === 'ios') return 'IOS';
  return null;
}

// 권한·토큰을 읽어 서버 등록을 맞춘다. 로그인하고 가입을 마친 상태에서만 부른다.
// - 권한이 없으면 등록한 적이 있을 때만 해제한다(기기 설정에서 알림을 끈 경우).
// - 토큰이 바뀌었거나(갱신) 이번 실행에서 아직 등록하지 않았으면 등록한다.
// 실패해도 앱 이용에는 지장이 없어 오류를 밖으로 던지지 않는다. 다음 복귀·재실행 때 다시 맞춘다.
export async function syncPushDevice(nextToken?: string): Promise<void> {
  const platform = devicePlatform();
  if (!platform) return;
  try {
    if ((await push.checkPermission()) !== 'granted') {
      if (registeredToken) await unregisterCurrentDevice();
      return;
    }
    const token = nextToken ?? (await push.getToken());
    if (!token || token === registeredToken) return;
    await registerWithRetry(getInstallationId(), token, platform);
    registeredToken = token;
  } catch {
    // 등록하지 못해도 알림 목록은 앱 안에서 볼 수 있다.
  }
}

// 로그아웃 전에 이 기기의 등록을 푼다(접근 토큰이 있을 때 불러야 한다). 오래 걸리면 기다리지 않고 로그아웃을 이어 간다.
export async function unregisterCurrentDevice(): Promise<void> {
  if (!devicePlatform()) return;
  registeredToken = null;
  await Promise.race([unregisterPushDevice(getInstallationId()).catch(() => {}), sleep(UNREGISTER_TIMEOUT_MS)]);
}

// 탈퇴처럼 서버가 등록을 지운 경우, 이 기기가 기억한 값만 비운다.
export function forgetRegisteredDevice(): void {
  registeredToken = null;
}
