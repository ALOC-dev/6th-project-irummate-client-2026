// 카카오 로그인 위조 요청 방지용 일회용 state 값(1학기에 없던 보호).
// 로그인을 시작할 때 무작위 값을 만들어 카카오 인증 주소에 붙이고, 돌아온 주소의 값과 대조한다.
// 카카오 페이지에 다녀오는 동안 웹 페이지가 새로 로드되므로 메모리가 아닌 sessionStorage에 둔다.
// 코드 교환 직전에 일치하는 값만 지운다. 이전 시도의 늦은 응답은 새 시도를 끝낼 수 없다.
const STORAGE_KEY = 'irummate.kakaoOAuthState';

// 콜백 화면이 열리기 전 연속으로 도착하는 앱 연결도 한 번만 받는다. 코드와 주소는 보관하지 않는다.
let claimedState: string | null = null;

function randomState(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export const kakaoOAuthState = {
  // 새 값을 만들어 저장하고 돌려준다. 이전에 시작한 로그인의 값은 덮어쓴다.
  issue(): string {
    const state = randomState();
    // 저장할 수 없으면 복귀 후 검증도 불가능하므로 로그인 시작 단계에서 실패를 알린다.
    window.sessionStorage.setItem(STORAGE_KEY, state);
    claimedState = null;
    return state;
  },
  matches(received: string | null): boolean {
    try {
      return Boolean(received) && window.sessionStorage.getItem(STORAGE_KEY) === received;
    } catch {
      return false;
    }
  },
  consume(received: string | null): boolean {
    return kakaoOAuthState.matches(received) && kakaoOAuthState.clear();
  },
  // Apple·심사용 로그인을 선택하면 이전 카카오 창에서 돌아오는 응답도 무효로 만든다.
  clear(): boolean {
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
      claimedState = null;
      return true;
    } catch {
      return false;
    }
  },
  // 앱 연결이 이미 수락한 응답은 콜백 화면이 최종 처리한다.
  abandon(state: string): void {
    if (state !== claimedState) kakaoOAuthState.consume(state);
  },
};

// 앱 복귀와 웹 직접 진입에서 같은 기준으로 확인한다. 중복된 값이나 성공·실패가 섞인 응답은 거부한다.
export function readKakaoCallback(params: URLSearchParams) {
  const states = params.getAll('state');
  const codes = params.getAll('code');
  const errors = params.getAll('error');
  const state = states[0];
  if (states.length !== 1 || !state || codes.length + errors.length !== 1) return null;
  if (codes[0]) return { state, code: codes[0] };
  if (errors[0]) return { state, code: null };
  return null;
}

// 화면 이동이 막혀도 이 시도의 중복만 막는다. 다음 로그인에서 issue()가 새 state를 발급한다.
export function tryClaimKakaoCallback(params: URLSearchParams): boolean {
  const response = readKakaoCallback(params);
  if (!response || response.state === claimedState || !kakaoOAuthState.matches(response.state)) return false;
  claimedState = response.state;
  return true;
}
