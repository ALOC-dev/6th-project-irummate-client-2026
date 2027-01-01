// 앱 설치 단위 식별자(UUID). 기기 토큰 등록(PUT /api/push-tokens/{installationId})의 키다.
// 로그인 정보가 아니라 기기 표시라 기기 저장소에 둔다. 앱을 지우면 사라지고 다시 설치하면 새로 만든다.
const STORAGE_KEY = 'irummate.pushInstallationId';

// randomUUID가 없는 오래된 WebView에서는 같은 모양(UUID v4)을 직접 만든다.
function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getInstallationId(): string {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && UUID_PATTERN.test(saved)) return saved;
    const created = uuid();
    window.localStorage.setItem(STORAGE_KEY, created);
    return created;
  } catch {
    // 저장소를 쓸 수 없으면 이번 실행 동안만 쓴다(다음 실행에 새 값으로 다시 등록됨).
    return uuid();
  }
}
