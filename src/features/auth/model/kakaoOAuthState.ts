import { AGE_DOCUMENT_VERSION, type AgeConfirmation } from './ageConfirmation';

// 카카오 로그인 위조 요청 방지용 일회용 state 값(1학기에 없던 보호).
// 로그인을 시작할 때 무작위 값을 만들어 카카오 인증 주소에 붙이고, 돌아온 주소의 값과 대조한다.
// 카카오 페이지에 다녀오는 동안 웹 페이지가 새로 로드되므로 메모리가 아닌 sessionStorage에 둔다.
// 로그인 토큰이 아니라 "이 요청은 내가 시작했다"는 표시라 토큰 저장 금지 규칙에 해당하지 않는다. 대조하면 바로 지운다.
// 로그인 화면에서 받은 만 14세 확인의 문서 버전도 함께 둔다. 콜백은 대조에 성공했을 때만 이 값을 서버에 보낸다.
const STORAGE_KEY = 'irummate.kakaoOAuthState';

function randomState(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

interface StoredState {
  state: string;
  ageDocumentVersion: string | null;
}

function readStored(raw: string | null): StoredState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<StoredState> | null;
    if (!value || typeof value.state !== 'string' || !value.state) return null;
    return { state: value.state, ageDocumentVersion: typeof value.ageDocumentVersion === 'string' ? value.ageDocumentVersion : null };
  } catch {
    return null;
  }
}

export interface KakaoOAuthStateResult {
  matched: boolean;
  // 대조에 성공했고 로그인을 시작할 때 만 14세 확인을 받았으면 그 값. 아니면 null.
  age: AgeConfirmation | null;
}

export const kakaoOAuthState = {
  // 새 값을 만들어 저장하고 돌려준다. 이전에 시작한 로그인의 값은 덮어쓴다.
  issue(age: AgeConfirmation | null = null): string {
    const state = randomState();
    const stored: StoredState = { state, ageDocumentVersion: age?.ageDocumentVersion ?? null };
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    } catch {
      // 저장하지 못하면 돌아왔을 때 대조에 실패해 로그인 화면으로 돌아간다.
    }
    return state;
  },
  // 돌아온 값을 대조하고 만 14세 확인 값을 함께 돌려준다. 결과와 상관없이 저장한 값은 지운다(재사용 차단).
  take(received: string | null): KakaoOAuthStateResult {
    let saved: StoredState | null = null;
    try {
      saved = readStored(window.sessionStorage.getItem(STORAGE_KEY));
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      return { matched: false, age: null };
    }
    const matched = Boolean(saved) && saved?.state === received;
    const version = matched ? saved?.ageDocumentVersion : null;
    return { matched, age: version === AGE_DOCUMENT_VERSION ? { ageConfirmed: true, ageDocumentVersion: version } : null };
  },
  // 돌아온 값이 저장한 값과 같은지만 본다.
  consume(received: string | null): boolean {
    return kakaoOAuthState.take(received).matched;
  },
};
