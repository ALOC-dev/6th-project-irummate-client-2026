// 이 기기에서 푸시 알림을 받기로 했는지(이슈 #163). 회원이 직접 고른 값이며 OS 권한·서버 수신 설정과 따로 둔다.
// on: 신청함, off: 나중에 또는 해제함, null: 아직 고르지 않음(안내를 보인다).
// 로그인 정보가 아니라 기기 선택이라 기기 저장소에 둔다. 로그아웃해도 남아 로그인할 때마다 다시 묻지 않는다.
export type PushOptIn = 'on' | 'off';

const OPT_IN_KEY = 'irummate.pushOptIn';
// 서버에 이 기기를 등록해 둔 상태인지. 앱을 다시 켠 뒤에도 권한 철회를 알아차려 등록을 풀 때 쓴다.
const REGISTERED_KEY = 'irummate.pushRegistered';
// 이용 해제가 끝나지 않았는지(서버 등록 해제나 토큰 삭제 실패). 남아 있으면 앱에 돌아오거나 다시 켤 때 이어서 한다.
const RELEASE_PENDING_KEY = 'irummate.pushReleasePending';

const listeners = new Set<() => void>();
// 저장소를 쓸 수 없을 때 이번 실행 동안만 쓰는 값
const memory = new Map<string, string>();

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

function write(key: string, value: string | null): void {
  memory.delete(key);
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    if (value !== null) memory.set(key, value);
  }
}

export const pushOptIn = {
  get(): PushOptIn | null {
    const value = read(OPT_IN_KEY);
    return value === 'on' || value === 'off' ? value : null;
  },
  set(value: PushOptIn): void {
    write(OPT_IN_KEY, value);
    for (const listener of listeners) listener();
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

function flag(key: string) {
  return { get: () => read(key) === '1', set: (on: boolean) => write(key, on ? '1' : null) };
}

export const pushRegistered = flag(REGISTERED_KEY);
export const pushReleasePending = flag(RELEASE_PENDING_KEY);
