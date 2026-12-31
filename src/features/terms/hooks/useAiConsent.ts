import { changeAiConsent, changeUsageAnalyticsConsent, findMyAiConsent, findMyUsageAnalyticsConsent } from '../api/termsApi';
import { useOptionalConsent, type OptionalConsent } from './useOptionalConsent';

export const termsQueryKeys = {
  all: ['terms'] as const,
  aiConsent: () => [...termsQueryKeys.all, 'aiConsent'] as const,
  usageAnalyticsConsent: () => [...termsQueryKeys.all, 'usageAnalyticsConsent'] as const,
};

export type AiConsent = OptionalConsent;

// MY 개인정보 설정의 AI 학습 활용 동의
export function useAiConsent(): AiConsent {
  return useOptionalConsent({ queryKey: termsQueryKeys.aiConsent(), find: findMyAiConsent, change: changeAiConsent });
}

// MY 개인정보 설정의 서비스 이용 기록 분석 동의
export function useUsageAnalyticsConsent(): OptionalConsent {
  return useOptionalConsent({
    queryKey: termsQueryKeys.usageAnalyticsConsent(),
    find: findMyUsageAnalyticsConsent,
    change: (action) => changeUsageAnalyticsConsent(action),
  });
}
