// admin 공개 API: 바깥에서 쓸 컴포넌트·훅·타입만 export
// 관리자 화면(pages/admin)만 쓴다. 관리자 묶음에만 들어가도록 다른 곳에서 import하지 않는다.
export { useMatchingConfig, useSetMatchingConfig } from './hooks/useAdminMatchingConfig';
export { EMPTY_MATCHING_CONFIG, formatMatchDate, matchingConfigFailureMessage } from './model/adminMatchingConfigForm';
export { MatchingConfigForm } from './ui/MatchingConfigForm';
export type { AdminMatchingConfig } from './api/adminMatchingConfigApi';
