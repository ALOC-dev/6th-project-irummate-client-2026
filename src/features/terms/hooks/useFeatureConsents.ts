import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { isAppError } from '@shared/api';

import {
  changeContactConsent,
  changeFeatureConsent,
  findMyContactContexts,
  findMyFeatureConsents,
} from '../api/featureConsentApi';
import type { FeatureConsentType } from '../config/featureConsents';
import type { OptionalConsentAction } from '../model/aiConsent';
import { findContactContext, type ContactContext } from '../model/contactConsent';
import { termsQueryKeys } from './useAiConsent';

const SAVE_FAILED = '동의를 저장하지 못했어요. 잠시 후 다시 시도해 주세요';
const WITHDRAW_FAILED = '동의를 철회하지 못했어요. 잠시 후 다시 시도해 주세요';
const STATE_CHANGED = '동의 상태가 바뀌었어요. 내용을 확인한 뒤 다시 시도해 주세요';
const VERSION_CHANGED = '동의서가 바뀌었어요. 앱을 업데이트한 뒤 다시 시도해 주세요';

function messageOf(error: unknown, action: OptionalConsentAction | undefined): string | null {
  if (!error) return null;
  const failed = action === 'WITHDRAW' ? WITHDRAW_FAILED : SAVE_FAILED;
  if (!isAppError(error)) return failed;
  if (error.code === 'CONSENT_STATE_CHANGED') return STATE_CHANGED;
  if (error.code === 'CONSENT_VERSION_CONFLICT') return VERSION_CHANGED;
  return error.kind === 'network' ? error.message : failed;
}

interface ChangeInput {
  type: FeatureConsentType;
  action: OptionalConsentAction;
  // 서버가 받아들인 뒤, 동의 상태를 다시 읽기 전에 부른다(동의 전에 받은 화면 데이터를 비울 때).
  onSaved?: (() => unknown) | undefined;
}

// 기능별 동의 상태와 바꾸기. 거절(409)되면 최신 상태만 다시 읽고, 다시 동의할지는 사용자가 정한다.
export function useFeatureConsents() {
  const client = useQueryClient();
  const queryKey = termsQueryKeys.featureConsents();
  const query = useQuery({ queryKey, queryFn: findMyFeatureConsents });
  const mutation = useMutation({
    mutationFn: async ({ type, action, onSaved }: ChangeInput) => {
      if (!query.data) throw new Error('동의 상태를 읽기 전입니다.');
      await changeFeatureConsent(type, action, query.data[type]);
      await onSaved?.();
    },
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
  const { refetch } = query;
  const retry = useCallback(() => void refetch(), [refetch]);

  return {
    states: query.data ?? null,
    isLoadError: query.data === undefined && query.isError,
    isChanging: mutation.isPending,
    errorMessage: messageOf(mutation.error, mutation.variables?.action),
    change: (input: ChangeInput) => {
      if (!mutation.isPending) mutation.mutate(input);
    },
    retry,
  };
}

export interface ContactConsent {
  context: ContactContext | null;
  isLoading: boolean;
  isLoadError: boolean;
  isChanging: boolean;
  errorMessage: string | null;
  change(action: OptionalConsentAction): void;
  refresh(): void;
}

// 최종 확정 상대 한 명에 대한 연락처 제공 동의
export function useContactConsent(partnerId: string, enabled: boolean): ContactConsent {
  const client = useQueryClient();
  const queryKey = termsQueryKeys.contactContexts();
  const query = useQuery({ queryKey, queryFn: findMyContactContexts, enabled });
  // 다시 읽기에 실패하면 이전 값으로 연락처를 계속 보여 주지 않는다.
  const context = query.data && !query.isError ? findContactContext(query.data, partnerId) : null;
  const mutation = useMutation({
    mutationFn: async (action: OptionalConsentAction) => {
      if (!context) throw new Error('확정 건을 읽기 전입니다.');
      await changeContactConsent(action, context);
    },
    // 철회가 저장되면 다시 읽기를 기다리지 않고 바로 연락처를 숨긴다(느린 연결·오프라인에서도 남지 않게).
    onSuccess: (_data, action) => {
      if (action !== 'WITHDRAW') return;
      client.setQueryData<ContactContext[]>(queryKey, (contexts) =>
        contexts?.map((item) => (item.partnerId === partnerId ? { ...item, agreed: false, available: false } : item)),
      );
    },
    onSettled: () => client.invalidateQueries({ queryKey }),
  });

  return {
    context,
    isLoading: enabled && query.isPending,
    isLoadError: query.isError,
    isChanging: mutation.isPending,
    errorMessage: messageOf(mutation.error, mutation.variables),
    change: (action) => {
      if (!mutation.isPending) mutation.mutate(action);
    },
    refresh: () => void query.refetch(),
  };
}
