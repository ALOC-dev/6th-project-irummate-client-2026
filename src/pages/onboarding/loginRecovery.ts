// 로그인 요청이 이 시간(ms) 안에 끝나지 않으면 늦어진다고 알리고 요청 취소를 보인다(심사용 로그인·Apple 로그인, ADR 0030).
// 앱의 네이티브 HTTP는 요청을 취소하지 못해서, 취소하면 그 요청의 결과를 버린다.
export const LOGIN_RECOVERY_MS = 20_000;

export const LOGIN_STALLED_MESSAGE = '응답이 늦어지고 있어요. 계속 기다리거나 요청을 취소하고 다시 시도해 주세요';
