import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { setMswHasSurvey, setMswMatchingPhase } from '@test/msw/handlers/roommateSurvey';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';

import { MATCH_COPY } from '../config/matchCopy';
import type { LikeFilter } from '../model/recommendationGroups';
import { MatchTabView } from './MatchTabView';

function renderView(filter: LikeFilter = 'all') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const handlers = { onFilterChange: vi.fn(), onOpenMate: vi.fn(), onOpenSurvey: vi.fn() };
  render(
    <QueryClientProvider client={client}>
      <MatchTabView userId="me" filter={filter} {...handlers} />
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), ...handlers };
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

describe('매칭 중', () => {
  it('D-day, 오늘의 추천 3장(가려짐), 모든 추천', async () => {
    renderView();
    expect(await screen.findByText(`${MATCH_COPY.deadlinePrefix} D-7`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1번째 추천 카드 확인하기' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '3번째 추천 카드 확인하기' })).toBeInTheDocument();
    // 이전 추천 6장 중 내가 거절한 1장을 뺀 5장
    const list = screen.getByRole('region', { name: /모든 추천/ });
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
  });

  it('카드를 공개하면 모든 추천에 올라가고, 누르면 프로필로 간다', async () => {
    const { user, onOpenMate } = renderView();
    await user.click(await screen.findByRole('button', { name: '1번째 추천 카드 확인하기' }));
    const list = screen.getByRole('region', { name: /모든 추천/ });
    expect(within(list).getAllByRole('listitem')).toHaveLength(6);

    // 첫 줄은 나를 좋아한 사람(매칭 성사)이다.
    const rows = within(list).getAllByRole('listitem');
    await user.click(within(rows[0]!).getByRole('button'));
    expect(onOpenMate).toHaveBeenCalledWith('mate-prev-1');
  });

  it('필터를 누르면 바꾼 값을 넘긴다', async () => {
    const { user, onFilterChange } = renderView();
    await user.click(await screen.findByRole('button', { name: MATCH_COPY.filters.likedMe }));
    expect(onFilterChange).toHaveBeenCalledWith('likedMe');
  });

  it('필터 결과가 없으면 필터별 문구', async () => {
    server.use(
      http.get('*/api/matching/status', () =>
        HttpResponse.json({ status: 200, code: 'OK', message: 'OK', data: [], errors: null }),
      ),
    );
    renderView('likedMe');
    expect(await screen.findByText(MATCH_COPY.emptyLikedMe)).toBeInTheDocument();
  });

  it('오늘 카드가 없으면 추천 받기 버튼을 보이고, 누르면 추천을 요청한다', async () => {
    let requested = 0;
    server.use(
      http.get('*/api/matching/status', () =>
        HttpResponse.json({ status: 200, code: 'OK', message: 'OK', data: [], errors: null }),
      ),
      http.post('*/api/matching/match', () => {
        requested += 1;
        return HttpResponse.json({ status: 200, code: 'OK', message: 'OK', data: null, errors: null });
      }),
    );
    const { user } = renderView();
    await user.click(await screen.findByRole('button', { name: MATCH_COPY.requestButton }));
    await waitFor(() => expect(requested).toBe(1));
  });

  it('이미 받았다는 409가 오면 목록을 다시 받아 카드로 바뀐다', async () => {
    let statusCalls = 0;
    server.use(
      // 처음에는 오늘 카드가 없는 캐시, 다른 기기에서 받은 뒤에는 카드 3장
      http.get('*/api/matching/status', () => {
        statusCalls += 1;
        return statusCalls === 1
          ? HttpResponse.json({ status: 200, code: 'OK', message: 'OK', data: [], errors: null })
          : undefined;
      }),
      http.post('*/api/matching/match', () =>
        HttpResponse.json({ status: 409, code: 'MATCH_ALREADY_REROLLED_TODAY', message: '이미 추천을 받았습니다.' }, { status: 409 }),
      ),
    );
    const { user } = renderView();
    await user.click(await screen.findByRole('button', { name: MATCH_COPY.requestButton }));
    expect(await screen.findByRole('button', { name: '1번째 추천 카드 확인하기' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: MATCH_COPY.requestButton })).not.toBeInTheDocument();
  });

  it('카드를 공개하면 포커스가 카드 안 프로필 버튼으로 옮겨진다', async () => {
    const { user } = renderView();
    await user.click(await screen.findByRole('button', { name: '1번째 추천 카드 확인하기' }));
    const card = screen.getAllByRole('button', { name: /닉네임/ })[0]!;
    await waitFor(() => expect(card).toHaveFocus());
  });

  it('이전·다음 버튼은 누르는 영역이 44px 이상이다', async () => {
    renderView();
    const next = await screen.findByRole('button', { name: '다음 추천' });
    expect(next).toHaveClass('h-11', 'w-11');
  });

  it('설문을 내지 않았으면 설문 필요 안내와 설문 시작', async () => {
    setMswHasSurvey(false);
    const { user, onOpenSurvey } = renderView();
    expect(await screen.findByText(MATCH_COPY.surveyRequiredTitle)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: MATCH_COPY.surveyStart }));
    expect(onOpenSurvey).toHaveBeenCalled();
  });

  it('일정상 매칭 중인데 서버가 기간 아님(403)이면 그 안내', async () => {
    server.use(
      http.get('*/api/matching/status', () =>
        HttpResponse.json({ status: 403, code: 'MATCH_NOT_OPEN', message: '오늘은 매칭 가능 날짜가 아닙니다.' }, { status: 403 }),
      ),
    );
    renderView();
    expect(await screen.findByText(MATCH_COPY.notOpenTitle)).toBeInTheDocument();
  });
});

describe('일정 조회', () => {
  it('일정이 정해지지 않았으면 매칭 기간 아님 안내만 보이고 추천·설문을 부르지 않는다', async () => {
    setMswMatchingPhase('unset');
    const requested: string[] = [];
    server.events.on('request:start', ({ request }) => requested.push(new URL(request.url).pathname));
    renderView();
    expect(await screen.findByText(MATCH_COPY.notOpenTitle)).toBeInTheDocument();
    expect(screen.queryByText(MATCH_COPY.notOpenDescription)).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(requested).toEqual(['/api/matching/config']);
    server.events.removeAllListeners('request:start');
  });

  it('그 밖의 실패면 오류 안내, 다시 시도하면 매칭 화면', async () => {
    server.use(
      http.get('*/api/matching/config', () => HttpResponse.json({ status: 500, code: 'INTERNAL_ERROR' }, { status: 500 }), {
        once: true,
      }),
    );
    const { user } = renderView();
    await user.click(await screen.findByRole('button', { name: MATCH_COPY.retry }));
    expect(await screen.findByRole('region', { name: /모든 추천/ })).toBeInTheDocument();
  });
});

describe('매칭 시작 전', () => {
  it('설문 기간, 설문 전: 매칭 화면 대신 설문 시작', async () => {
    setMswMatchingPhase('survey');
    setMswHasSurvey(false);
    const { user, onOpenSurvey } = renderView();
    await user.click(await screen.findByRole('button', { name: MATCH_COPY.surveyStart }));
    expect(onOpenSurvey).toHaveBeenCalled();
    expect(screen.queryByRole('region', { name: /모든 추천/ })).not.toBeInTheDocument();
  });

  it('설문 조회가 실패하면 설문 시작 대신 오류 안내와 다시 시도', async () => {
    setMswMatchingPhase('survey');
    server.use(
      http.get('*/api/surveys/me', () => HttpResponse.json({ status: 500, code: 'INTERNAL_ERROR' }, { status: 500 }), { once: true }),
    );
    const { user } = renderView();
    await user.click(await screen.findByRole('button', { name: MATCH_COPY.retry }));
    expect(screen.queryByRole('button', { name: MATCH_COPY.surveyStart })).not.toBeInTheDocument();
    // 다시 받으면 이미 낸 설문이라 "설문 수정"
    expect(await screen.findByRole('button', { name: MATCH_COPY.surveyEdit })).toBeInTheDocument();
  });

  it('설문을 냈으면 설문 수정', async () => {
    setMswMatchingPhase('survey');
    renderView();
    expect(await screen.findByRole('button', { name: MATCH_COPY.surveyEdit })).toBeInTheDocument();
    expect(screen.getByText(MATCH_COPY.beforeStartDoneDescription)).toBeInTheDocument();
  });

  it('설문 시작 전이면 버튼 없이 설문 열리는 날 안내', async () => {
    setMswMatchingPhase('beforeSurvey');
    setMswHasSurvey(false);
    renderView();
    expect(await screen.findByText(/생활 패턴 설문은 .+부터 할 수 있어요/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('매칭 종료', () => {
  it('종료 안내', async () => {
    setMswMatchingPhase('ended');
    renderView();
    expect(await screen.findByText(MATCH_COPY.endedTitle)).toBeInTheDocument();
  });
});
