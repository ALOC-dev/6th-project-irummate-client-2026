// 로그인 실패 표시(주소의 ?error=이유) → 로그인 화면 토스트 문구.
// 이유는 카카오 콜백 실패(invalid·failed)와 로그인 시작 실패(start), 서버가 막은 계정(banned·withdrawn), 가입 토큰 만료(signupExpired)다. Apple 로그인 실패도 failed 문구를 쓴다.
// sessionReset은 주소로 받지 않고, 늦게 온 로그인 응답 때문에 로그아웃됐을 때 로그인 화면이 직접 고른다(ADR 0030).
// 사용자가 취소한 것은 안내하지 않는다.
export const LOGIN_ERROR_PARAM = 'error';

// 콜백 실패 이유 + 서버 오류 코드 → 주소에 넘길 이유. 정지·탈퇴 계정은 다시 시도해도 같아서 따로 알린다.
export function loginErrorReason(reason: string, code: string | undefined): string {
  if (code === 'ACCOUNT_BANNED') return 'banned';
  if (code === 'ACCOUNT_WITHDRAWN') return 'withdrawn';
  return reason;
}

export function loginErrorMessage(reason: string | null): string | null {
  if (!reason) return null;
  if (reason === 'start') return '카카오 로그인을 열지 못했어요. 다시 시도해 주세요';
  if (reason === 'banned') return '이용이 정지된 계정이에요. 문의는 운영팀에 남겨 주세요';
  if (reason === 'withdrawn') return '탈퇴한 계정이라 로그인할 수 없어요';
  if (reason === 'signupExpired') return '가입 시간이 지났어요. 다시 로그인해 주세요';
  if (reason === 'sessionReset') return '로그인 정보가 바뀌어 로그아웃했어요. 다시 로그인해 주세요';
  return '로그인하지 못했어요. 다시 시도해 주세요';
}
