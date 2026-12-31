// 관리자 매칭 일정 화면(AD-07)의 입력 검사·표시·실패 안내. 서버 규칙(설문 시작 ≤ 매칭 시작 < 매칭 종료)을 저장 전에 미리 알려 준다.
import { isAppError } from '@shared/api';

import { ADMIN_MATCH_DATE_FORMAT, type AdminMatchingConfig } from '../api/adminMatchingConfigApi';

export type MatchingConfigField = keyof AdminMatchingConfig;
export type MatchingConfigErrors = Partial<Record<MatchingConfigField, string>>;

export const MATCHING_CONFIG_FIELDS: ReadonlyArray<{ name: MatchingConfigField; label: string }> = [
  { name: 'surveyStartDate', label: '설문 시작' },
  { name: 'matchStartDate', label: '매칭 시작' },
  { name: 'matchEndDate', label: '매칭 종료' },
];

export const EMPTY_MATCHING_CONFIG: AdminMatchingConfig = { surveyStartDate: '', matchStartDate: '', matchEndDate: '' };

// 입력 값 검사. 빈 칸은 빈 칸 오류만, 세 칸이 모두 차 있을 때만 순서를 본다. 문제가 없으면 빈 객체.
// datetime-local 입력은 분 단위 'YYYY-MM-DDTHH:mm'을 주므로 서버 형식과 같다.
export function matchingConfigErrors(config: AdminMatchingConfig): MatchingConfigErrors {
  const errors: MatchingConfigErrors = {};
  for (const { name, label } of MATCHING_CONFIG_FIELDS) {
    if (!config[name]) errors[name] = `${label} 시각을 정해 주세요`;
    else if (!ADMIN_MATCH_DATE_FORMAT.test(config[name])) errors[name] = `${label} 시각을 분 단위로 정해 주세요`;
  }
  if (Object.keys(errors).length > 0) return errors;
  if (config.surveyStartDate > config.matchStartDate) errors.matchStartDate = '매칭 시작은 설문 시작과 같거나 뒤여야 해요';
  if (config.matchStartDate >= config.matchEndDate) errors.matchEndDate = '매칭 종료는 매칭 시작보다 뒤여야 해요';
  return errors;
}

export function isSameMatchingConfig(a: AdminMatchingConfig, b: AdminMatchingConfig): boolean {
  return MATCHING_CONFIG_FIELDS.every(({ name }) => a[name] === b[name]);
}

// '2026-12-29T09:05' → '2026.12.29 09:05'. 읽을 수 없으면 '-'.
export function formatMatchDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  return match ? `${match[1]}.${match[2]}.${match[3]} ${match[4]}:${match[5]}` : '-';
}

// 저장 실패 안내. 서버 규칙: 형식·순서가 틀리면 400.
export function matchingConfigFailureMessage(error: unknown): string {
  if (isAppError(error) && error.status === 400) return '일정 순서와 형식을 다시 확인해 주세요';
  return '저장하지 못했어요. 잠시 후 다시 시도해 주세요';
}
