import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { fail } from '@test/msw/handlers/envelope';
import { getMswCardStatus } from '@test/msw/handlers/roommate';
import { setMswHasSurvey, setMswMatchingPhase } from '@test/msw/handlers/roommateSurvey';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';
import { http } from 'msw';

import type { SurveyDraft } from '../model/surveyAnswers';
import { useConfirmMatch, useMatchReaction } from './useMatchActions';
import { useMatchingPhase } from './useMatchingPhase';
import { useMateProfile } from './useMateProfile';
import { useRecommendations } from './useRecommendations';
import { useMySurvey, useSaveSurvey } from './useSurvey';

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return { client, Wrapper };
}

function render<T>(hook: () => T) {
  const { client, Wrapper } = wrapper();
  return { client, ...renderHook(hook, { wrapper: Wrapper }) };
}

beforeEach(() => {
  // 로그인된 상태 흉내: 통신 계층이 MSW 접근 토큰을 붙이게 한다(auth feature 없이).
  registerAuthHandlers({
    getAccessToken: () => mswAccessToken,
    setAccessToken: () => {},
    clearAccessToken: () => {},
    onAuthExpired: () => {},
    onTokenRefreshed: () => {},
  });
  setSessionScenario({ session: 'certified' });
});

afterEach(() => {
  window.localStorage.clear();
});

describe('useMatchingPhase', () => {
  it('일정을 받으면 그 단계', async () => {
    setMswMatchingPhase('survey');
    const { result } = render(() => useMatchingPhase());
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', phase: 'survey' }));
  });

  it('일정이 정해지지 않았으면(404) 매칭 기간이 아닌 것으로 본다', async () => {
    setMswMatchingPhase('unset');
    const { result } = render(() => useMatchingPhase());
    await waitFor(() => expect(result.current.status).toBe('unset'));
  });

  it('그 밖의 실패면 오류, 다시 시도하면 다시 받는다', async () => {
    server.use(http.get('*/api/matching/config', () => fail(500, 'INTERNAL_ERROR', '서버 내부 오류입니다.'), { once: true }));
    const { result } = render(() => useMatchingPhase());
    await waitFor(() => expect(result.current).toMatchObject({ status: 'error', network: false }));
    act(() => {
      if (result.current.status === 'error') result.current.retry();
    });
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', phase: 'matching' }));
  });
});

describe('useRecommendations', () => {
  it('오늘의 추천과, 공개한 오늘 카드가 올라가는 모든 추천', async () => {
    const { result } = render(() => useRecommendations({ userId: 'me', filter: 'all' }));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.today.map((card) => card.userId)).toEqual(['mate-today-1', 'mate-today-2', 'mate-today-3']);
    expect(result.current.all.map((card) => card.userId)).not.toContain('mate-today-1');

    act(() => result.current.reveal('mate-today-1'));
    expect(result.current.all.map((card) => card.userId)).toContain('mate-today-1');
    expect([...result.current.revealedIds]).toEqual(['mate-today-1']);
  });

  it('설문을 내지 않았으면 막힌 이유가 설문 필요', async () => {
    setMswHasSurvey(false);
    const { result } = render(() => useRecommendations({ userId: 'me', filter: 'all' }));
    await waitFor(() => expect(result.current.block).toBe('surveyRequired'));
    expect(result.current.today).toEqual([]);
  });

  it('매칭 기간이 아니면 막힌 이유가 기간 아님', async () => {
    setMswMatchingPhase('ended');
    const { result } = render(() => useRecommendations({ userId: 'me', filter: 'all' }));
    await waitFor(() => expect(result.current.block).toBe('notOpen'));
  });

  it('enabled가 false면 부르지 않는다', () => {
    const { result } = render(() => useRecommendations({ userId: 'me', filter: 'all', enabled: false }));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.block).toBeNull();
  });
});

describe('useMateProfile', () => {
  it.each([
    ['mate-prev-1', 'found'],
    ['mate-prev-6', 'found'],
    ['mate-prev-5', 'notFound'],
    ['nobody', 'notFound'],
  ])('%s → %s', async (mateId, status) => {
    const { result } = render(() => useMateProfile(mateId));
    await waitFor(() => expect(result.current.status).toBe(status));
  });

  it('매칭 성사한 사람은 거절하기 버튼', async () => {
    const { result } = render(() => useMateProfile('mate-prev-1'));
    await waitFor(() => expect(result.current.status).toBe('found'));
    if (result.current.status !== 'found') throw new Error('not found');
    expect(result.current.reaction.reject).toBe('decline');
  });
});

describe('useMatchReaction', () => {
  it('좋아요가 받아들여지면 바뀐 상태를 돌려주고 프로필도 바로 바뀐다', async () => {
    const { result } = render(() => ({ profile: useMateProfile('mate-today-2'), react: useMatchReaction() }));
    await waitFor(() => expect(result.current.profile.status).toBe('found'));

    let next: unknown;
    await act(async () => {
      next = await result.current.react.mutateAsync({ mateId: 'mate-today-2', reaction: 'HEART' });
    });
    expect(next).toBe('HEART_MATCHED');
    expect(getMswCardStatus('mate-today-2')).toBe('HEART_MATCHED');
    await waitFor(() => {
      if (result.current.profile.status !== 'found') throw new Error('not found');
      expect(result.current.profile.reaction.relation).toBe('matched');
    });
  });

  it('거절하면 프로필에서 사라진다', async () => {
    const { result } = render(() => ({ profile: useMateProfile('mate-prev-1'), react: useMatchReaction() }));
    await waitFor(() => expect(result.current.profile.status).toBe('found'));
    await act(async () => {
      await result.current.react.mutateAsync({ mateId: 'mate-prev-1', reaction: 'REJECT' });
    });
    await waitFor(() => expect(result.current.profile.status).toBe('notFound'));
  });

  it('409면 오류를 넘기고 목록을 다시 받는다', async () => {
    const { result } = render(() => ({ profile: useMateProfile('mate-today-3'), react: useMatchReaction() }));
    await waitFor(() => expect(result.current.profile.status).toBe('found'));
    await act(async () => {
      await expect(result.current.react.mutateAsync({ mateId: 'mate-today-3', reaction: 'HEART' })).rejects.toMatchObject({
        code: 'NOT_HEARTABLE_STATUS',
      });
    });
  });
});

describe('useConfirmMatch', () => {
  it('매칭 성사에서 확정하면 한쪽 확정이 된다', async () => {
    const { result } = render(() => ({ profile: useMateProfile('mate-prev-1'), confirm: useConfirmMatch() }));
    await waitFor(() => expect(result.current.profile.status).toBe('found'));
    await act(async () => {
      await result.current.confirm.mutateAsync('mate-prev-1');
    });
    await waitFor(() => {
      if (result.current.profile.status !== 'found') throw new Error('not found');
      expect(result.current.profile.card.matchStatus).toBe('CONFIRM_PENDING');
    });
  });
});

describe('useMySurvey · useSaveSurvey', () => {
  const draft: SurveyDraft = {
    answers: {
      BEDTIME: 1,
      SNORING: 1,
      SLEEP_TALKING: 1,
      ORGANIZING_STYLE: 1,
      SHOWER_FREQUENCY: 1,
      EATING_IN_ROOM: 1,
      TEMPERATURE_PREFERENCE: 1,
      SPEAKER_STYLE: 1,
      CALL_IN_ROOM: 1,
    },
    smokingStatus: 0,
    introduce: '아침형이에요',
    visibleProfileFields: ['BEDTIME'],
  };

  it('설문을 내지 않았으면 null, 내고 나면 다시 받아 채워진다', async () => {
    setMswHasSurvey(false);
    const { result } = render(() => ({ mine: useMySurvey(), save: useSaveSurvey() }));
    await waitFor(() => expect(result.current.mine.isSuccess).toBe(true));
    expect(result.current.mine.data).toBeNull();

    await act(async () => {
      await result.current.save.mutateAsync({ draft, isEdit: false });
    });
    await waitFor(() => expect(result.current.mine.data?.draft.introduce).toBe('아침형이에요'));
  });

  it('수정은 매칭 시작 전에만 된다', async () => {
    setMswMatchingPhase('survey');
    const { result } = render(() => useSaveSurvey());
    await act(async () => {
      await result.current.mutateAsync({ draft, isEdit: true });
    });
    setMswMatchingPhase('matching');
    await act(async () => {
      await expect(result.current.mutateAsync({ draft, isEdit: true })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    });
  });

  it('덜 채운 초안은 보내지 않는다', async () => {
    const { result } = render(() => useSaveSurvey());
    await act(async () => {
      await expect(
        result.current.mutateAsync({ draft: { ...draft, smokingStatus: null }, isEdit: false }),
      ).rejects.toThrow('설문을 다 채우지 않았습니다.');
    });
  });
});
