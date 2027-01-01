import { isAppError } from '@shared/api';
import { push, runtime } from '@shared/platform';

import { registerPushDevice, unregisterPushDevice } from '../api/pushDeviceApi';
import { getInstallationId } from './installationId';
import { pushOptIn, pushRegistered, pushReleasePending } from './pushOptIn';

// 이 기기의 푸시 등록 상태. 같은 토큰을 다시 보내지 않으려고 이번 실행에서 마지막으로 등록한 토큰을 기억한다.
let registeredToken: string | null = null;

const RETRY_DELAYS_MS = [1000, 3000];
const UNREGISTER_TIMEOUT_MS = 3000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// 연결 끊김·서버 오류만 다시 시도한다. 401·403 등은 다시 보내도 같다.
function isRetryable(error: unknown): boolean {
  return isAppError(error) && (error.kind === 'network' || error.kind === 'server');
}

async function withRetry(request: () => Promise<void>): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await request();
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

// 등록과 해제를 한 줄로 세운다. 겹치면 해제한 뒤에 늦게 끝난 등록이 기기를 다시 묶을 수 있다.
let queue: Promise<void> = Promise.resolve();

function enqueue(job: () => Promise<void>): Promise<void> {
  // 실패해도 앱 이용에는 지장이 없어 오류를 밖으로 던지지 않는다. 다음 복귀·재실행 때 다시 맞춘다.
  queue = queue.then(job).catch(() => {});
  return queue;
}

async function releaseServer(): Promise<void> {
  registeredToken = null;
  await withRetry(() => unregisterPushDevice(getInstallationId()));
  pushRegistered.set(false);
}

// 이용 해제: 서버 등록을 풀고 FCM 토큰을 지운다. 둘 다 끝나야 표시를 지워, 실패하면 다음에 이어서 한다.
async function finishRelease(): Promise<void> {
  await releaseServer();
  await push.deleteToken();
  pushReleasePending.set(false);
}

// 이용 신청·권한·토큰을 읽어 서버 등록을 맞춘다. 로그인하고 가입을 마친 상태에서만 부른다.
// - 이 기기에서 알림을 받기로 하지 않았으면 토큰을 만들지도 등록하지도 않는다. 끝나지 않은 해제만 이어서 한다.
// - 권한이 없으면 등록한 적이 있을 때만 해제한다(기기 설정에서 알림을 끈 경우, 앱을 다시 켠 뒤에도).
// - 토큰이 바뀌었거나(갱신) 이번 실행에서 아직 등록하지 않았으면 등록한다.
export function syncPushDevice(nextToken?: string): Promise<void> {
  const platform = devicePlatform();
  if (!platform) return Promise.resolve();
  return enqueue(async () => {
    if (pushOptIn.get() !== 'on') {
      if (pushReleasePending.get()) await finishRelease();
      return;
    }
    if ((await push.checkPermission()) !== 'granted') {
      if (registeredToken || pushRegistered.get()) await releaseServer();
      return;
    }
    const token = nextToken ?? (await push.getToken());
    // 토큰을 받는 사이에 해제했으면 등록하지 않는다.
    if (!token || token === registeredToken || pushOptIn.get() !== 'on') return;
    // 요청이 서버에 닿고 응답만 잃어도 나중에 풀 수 있게 먼저 표시한다.
    pushRegistered.set(true);
    await withRetry(() => registerPushDevice(getInstallationId(), { token, platform }));
    registeredToken = token;
  });
}

// 알림 받기: 신청을 기억하고 권한을 물은 뒤 등록한다. 권한을 거부하면 false(나중에 기기 설정에서 허용하면 자동으로 등록된다).
export async function enablePushDevice(): Promise<boolean> {
  pushOptIn.set('on');
  pushReleasePending.set(false);
  const granted = (await push.requestPermission()) === 'granted';
  await syncPushDevice();
  return granted;
}

// 이 기기의 알림 이용 해제. 서버 등록 해제와 토큰 삭제까지 끝났으면 true, 남았으면 false(다음 복귀·재실행 때 다시 시도).
// 서버의 일시 중단·분류별 설정은 건드리지 않는다.
export async function disablePushDevice(): Promise<boolean> {
  pushOptIn.set('off');
  pushReleasePending.set(true);
  await enqueue(async () => {
    if (pushReleasePending.get()) await finishRelease();
  });
  return !pushReleasePending.get();
}

// 로그아웃 전에 이 기기의 등록을 푼다(접근 토큰이 있을 때 불러야 한다). 오래 걸리면 기다리지 않고 로그아웃을 이어 간다.
// 알림 받기 선택은 남겨, 다시 로그인하면 그 계정으로 등록한다.
export async function unregisterCurrentDevice(): Promise<void> {
  if (!devicePlatform()) return;
  registeredToken = null;
  await Promise.race([
    unregisterPushDevice(getInstallationId()).then(() => pushRegistered.set(false), () => {}),
    sleep(UNREGISTER_TIMEOUT_MS),
  ]);
}

// 탈퇴처럼 서버가 등록을 지운 경우, 이 기기가 기억한 값만 비운다.
export function forgetRegisteredDevice(): void {
  registeredToken = null;
  pushRegistered.set(false);
}
