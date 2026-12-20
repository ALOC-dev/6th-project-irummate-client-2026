import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';

const TITLE = '기숙사 인증을 확인하고 있어요';

// [경로, 화면 ID, 뒤로 버튼]
const screens: Array<[string, string, boolean]> = [
  [paths.match, 'MC-01', false],
  [paths.mateProfile('7'), 'MC-02', true],
  [paths.matchResult('7'), 'MC-03', true],
];

// 화면은 지연 로딩이라 처음 불러오는 시간이 첫 테스트의 대기 시간에 들어가지 않게 먼저 불러 둔다.
beforeAll(async () => {
  await import('./match/MatchPage');
});

describe('매칭 화면의 기숙사 인증 안내', () => {
  afterEach(() => vi.useRealTimers());

  it.each(screens)('심사 중이면 %s(%s)에 안내를 띄운다', async (route, screenId, back) => {
    setSessionScenario({ session: 'pending' });
    renderWithProviders({ route });
    // 화면은 지연 로딩이라 파일의 첫 경우(매칭 탭)는 처음 불러오는 데 1초를 넘길 수 있다.
    expect(await screen.findByRole('heading', { name: new RegExp(`^${screenId} `) }, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '매칭', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: TITLE })).toBeInTheDocument();
    expect(screen.getByText('인증이 끝나면 바로 매칭을 시작할 수 있어요.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '뒤로' }) !== null).toBe(back);
  });

  it.each(screens)('인증을 건너뛰었으면 %s(%s)에 인증하기 안내를 띄운다', async (route, screenId, back) => {
    setSessionScenario({ session: 'uncertified' });
    renderWithProviders({ route });
    expect(await screen.findByRole('heading', { name: new RegExp(`^${screenId} `) }, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '기숙사 인증이 필요해요' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '기숙사 인증하기' })).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '뒤로' }) !== null).toBe(back);
  });

  it('잠시 뒤 확인 중 표시로 넘어간다', async () => {
    // 가짜 시계가 실제 시간과 함께 흘러서(shouldAdvanceTime), 느린 CI에서는 첫 화면을 확인하기 전에 이미 넘어갈 수 있다.
    // 그래서 처음 상태는 확인하지 않고, 바뀔 때까지 시계를 조금씩 넘기며 기다린다.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    setSessionScenario({ session: 'pending' });
    renderWithProviders({ route: paths.match });
    await screen.findByRole('status');
    expect(screen.getByText('인증 요청을 보냈어요')).toBeInTheDocument();
    await vi.waitFor(() => {
      act(() => { vi.advanceTimersByTime(300); });
      expect(screen.getByText('운영팀이 확인하고 있어요').closest('p')).toHaveAttribute('aria-hidden', 'false');
    });
    expect(screen.getByRole('status')).toHaveTextContent('운영팀이 확인하고 있어요');
  });

  it('인증을 마쳤으면 안내 없이 원래 화면을 보여준다', async () => {
    setSessionScenario({ session: 'certified' });
    renderWithProviders({ route: paths.match });
    expect(await screen.findByRole('heading', { name: /^MC-01 / })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: TITLE })).not.toBeInTheDocument();
  });

  it('홈으로 버튼은 홈으로 이동한다', async () => {
    setSessionScenario({ session: 'pending' });
    const { router } = renderWithProviders({ route: paths.match });
    await userEvent.click(await screen.findByRole('button', { name: '홈으로' }));
    expect(await screen.findByRole('heading', { name: /^HM-01 / })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.home);
  });
});
