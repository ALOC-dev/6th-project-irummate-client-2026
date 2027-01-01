import {
  changeAiConsent,
  changeFaqTransferConsent,
  changeUsageAnalyticsConsent,
  findMyAiConsent,
  findMyFaqTransferConsent,
  findMyUsageAnalyticsConsent,
} from '../api/termsApi';
import { useOptionalConsent, type OptionalConsent } from './useOptionalConsent';

export const termsQueryKeys = {
  all: ['terms'] as const,
  aiConsent: () => [...termsQueryKeys.all, 'aiConsent'] as const,
  usageAnalyticsConsent: () => [...termsQueryKeys.all, 'usageAnalyticsConsent'] as const,
  faqTransferConsent: () => [...termsQueryKeys.all, 'faqTransferConsent'] as const,
  featureConsents: () => [...termsQueryKeys.all, 'featureConsents'] as const,
  contactContexts: () => [...termsQueryKeys.all, 'contactContexts'] as const,
};

export type AiConsent = OptionalConsent;

// MY 개인정보 동의 관리의 AI 학습 활용 동의
export function useAiConsent(): AiConsent {
  return useOptionalConsent({ queryKey: termsQueryKeys.aiConsent(), find: findMyAiConsent, change: changeAiConsent });
}

// MY 개인정보 동의 관리의 서비스 이용 기록 분석 동의
export function useUsageAnalyticsConsent(): OptionalConsent {
  return useOptionalConsent({
    queryKey: termsQueryKeys.usageAnalyticsConsent(),
    find: findMyUsageAnalyticsConsent,
    change: (action) => changeUsageAnalyticsConsent(action),
  });
}

// MY 개인정보 동의 관리의 AI FAQ 국외이전. 철회하면 이룸봇은 다음 질문 때 서버의 403을 받고 다시 동의를 묻는다.
export function useFaqTransferConsent(): OptionalConsent {
  return useOptionalConsent({
    queryKey: termsQueryKeys.faqTransferConsent(),
    find: findMyFaqTransferConsent,
    change: changeFaqTransferConsent,
  });
}
