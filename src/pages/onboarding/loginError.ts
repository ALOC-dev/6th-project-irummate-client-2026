// 로그인 실패 표시(주소의 ?error=이유) → 로그인 화면 토스트 문구.
// 이유는 카카오 콜백 실패(cancelled·invalid·failed)와 로그인 시작 실패(start)다.
export const LOGIN_ERROR_PARAM = 'error';

export function loginErrorMessage(reason: string | null): string | null {
  if (!reason) return null;
  if (reason === 'cancelled') return '카카오 로그인을 취소했어요';
  if (reason === 'start') return '카카오 로그인을 열지 못했어요. 다시 시도해 주세요';
  return '로그인하지 못했어요. 다시 시도해 주세요';
}
