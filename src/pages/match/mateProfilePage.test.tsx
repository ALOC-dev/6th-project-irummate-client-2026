import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';

import { paths, routePatterns } from '@app/router/paths';
import { PROFILE_COPY } from '@features/roommate';
import { getMswCardStatus } from '@test/msw/handlers/roommate';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';
import { renderWithProviders } from '@test/renderWithProviders';

import MateProfilePage from './MateProfilePage';

// 카드 이름은 닉네임 기능 전까지 대체 문구다.
const NAME = '닉네임';

function Stub({ label }: { label: string }) {
  const state = useLocation().state as { toast?: string } | null;
  return <p>{label}: {state?.toast ?? ''}</p>;
}

function open(mateId: string, search = '') {
  const view = renderWithProviders({
    route: `${paths.mateProfile(mateId)}${search}`,
    routes: [
      { path: routePatterns.mateProfile, element: <MateProfilePage /> },
      { path: routePatterns.matchResult, element: <Stub label="결과 화면" /> },
      { path: paths.match, element: <Stub label="매칭 탭" /> },
    ],
  });
  return { ...view, user: userEvent.setup() };
}

const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  setSessionScenario({ session: 'certified' });
});

describe('하단 버튼', () => {
  it('추천만 됨: 매칭 제외 + 좋아요, 좋아요하면 결과 화면', async () => {
    const { user } = open('mate-today-1');
    expect(await screen.findByRole('heading', { name: NAME, level: 1 })).toBeInTheDocument();
    expect(screen.getByText('찰떡궁합')).toBeInTheDocument();
    expect(button(PROFILE_COPY.exclude)).toBeEnabled();
    await user.click(button(PROFILE_COPY.like));
    expect(await screen.findByText(/결과 화면/)).toBeInTheDocument();
    expect(getMswCardStatus('mate-today-1')).toBe('HEART_SENT');
  });

  it('나를 좋아함: 좋아요 보내고 매칭하기', async () => {
    open('mate-today-2');
    expect(await screen.findByRole('button', { name: PROFILE_COPY.likeAndMatch })).toBeInTheDocument();
    expect(screen.getAllByText(PROFILE_COPY.likedMe).length).toBeGreaterThan(0);
    // 머리글이 상태 표시줄 아래에서 시작한다(뒤로 버튼이 가려지지 않게).
    expect(screen.getByRole('banner')).toHaveClass('pt-[var(--safe-area-top)]');
  });

  it('내가 좋아함: 좋아요 보냄(꺼짐)', async () => {
    open('mate-prev-4');
    expect(await screen.findByRole('button', { name: PROFILE_COPY.likeSent })).toBeDisabled();
  });

  it('매칭 성사: 거절하기 하나', async () => {
    open('mate-prev-1');
    expect(await screen.findByRole('button', { name: PROFILE_COPY.decline })).toBeEnabled();
    expect(screen.queryByRole('button', { name: PROFILE_COPY.exclude })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: PROFILE_COPY.like })).not.toBeInTheDocument();
  });

  it('최종 확정: 거절하기를 흐리게 끈다', async () => {
    open('mate-prev-3');
    expect(await screen.findByRole('button', { name: PROFILE_COPY.decline })).toBeDisabled();
  });

  it.each([
    ['mate-today-3', '더 이상 매칭할 수 없는 상대예요'],
    ['mate-prev-6', '상대가 매칭을 이어가지 않기로 했어요'],
  ])('%s: 버튼 없이 사유', async (mateId, notice) => {
    open(mateId);
    expect(await screen.findByText(new RegExp(notice))).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: PROFILE_COPY.decline })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: PROFILE_COPY.like })).not.toBeInTheDocument();
  });

  it('상대가 먼저 상태를 바꿨으면(409) 안내', async () => {
    server.use(
      http.patch('*/api/matching/requests', () =>
        HttpResponse.json({ status: 409, code: 'NOT_HEARTABLE_STATUS', message: '하트를 전달할 수 없는 상태입니다.' }, { status: 409 }),
      ),
    );
    const { user } = open('mate-today-1');
    await user.click(await screen.findByRole('button', { name: PROFILE_COPY.like }));
    expect(await screen.findByRole('alert')).toHaveTextContent(PROFILE_COPY.staleReaction);
  });
});

describe('확인 시트', () => {
  it('매칭 제외: 취소하면 닫히고, 제외하면 안내와 함께 매칭 탭', async () => {
    const { user, router } = open('mate-today-1');
    await user.click(await screen.findByRole('button', { name: PROFILE_COPY.exclude }));
    const dialog = await screen.findByRole('dialog', { name: PROFILE_COPY.excludeTitle });
    expect(router.state.location.search).toBe('?confirm=exclude');
    expect(within(dialog).getByText(PROFILE_COPY.excludeBody(NAME))).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: PROFILE_COPY.cancel }));
    expect(router.state.location.search).toBe('');

    await user.click(button(PROFILE_COPY.exclude));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: PROFILE_COPY.excludeConfirm }));
    expect(await screen.findByText(`매칭 탭: ${PROFILE_COPY.excludedToast(NAME)}`)).toBeInTheDocument();
    expect(getMswCardStatus('mate-today-1')).toBe('REJECTED_BY_ME');
  });

  it('거절하기: 임시 문구 시트, 거절하면 안내와 함께 매칭 탭', async () => {
    const { user } = open('mate-prev-1');
    await user.click(await screen.findByRole('button', { name: PROFILE_COPY.decline }));
    const dialog = await screen.findByRole('dialog', { name: PROFILE_COPY.declineTitle(NAME) });
    expect(within(dialog).getByText(PROFILE_COPY.declineBody)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: PROFILE_COPY.declineConfirm }));
    expect(await screen.findByText(`매칭 탭: ${PROFILE_COPY.declinedToast(NAME)}`)).toBeInTheDocument();
    expect(getMswCardStatus('mate-prev-1')).toBe('REJECTED_BY_ME');
  });
});

describe('탭', () => {
  it('생활 패턴: 상대가 고른 항목마다 나 vs 상대', async () => {
    open('mate-today-1');
    const table = await screen.findByRole('table');
    const bedtime = within(table).getByRole('row', { name: /취침 시간대/ });
    // 내 설문 취침 3(11시~12시) = 상대 3
    expect(within(bedtime).getAllByText('11시~12시')).toHaveLength(2);
    expect(within(bedtime).getByText('같음')).toBeInTheDocument();
  });

  it('소개 탭으로 바꾸면 자기소개, 주소는 ?tab=intro(기록을 쌓지 않음)', async () => {
    const { user, router } = open('mate-today-1');
    await user.click(await screen.findByRole('tab', { name: PROFILE_COPY.tabs.intro }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('조용한 편이에요.');
    expect(router.state.location.search).toBe('?tab=intro');
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('화살표 키로 탭을 옮긴다', async () => {
    const { user } = open('mate-today-1');
    await user.click(await screen.findByRole('tab', { name: PROFILE_COPY.tabs.life }));
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: PROFILE_COPY.tabs.intro })).toHaveAttribute('aria-selected', 'true');
  });
});

it('없는 사람이면 안내와 매칭으로 가기', async () => {
  open('nobody');
  expect(await screen.findByText(PROFILE_COPY.notFoundTitle)).toBeInTheDocument();
  expect(button(PROFILE_COPY.goMatch)).toBeInTheDocument();
});
