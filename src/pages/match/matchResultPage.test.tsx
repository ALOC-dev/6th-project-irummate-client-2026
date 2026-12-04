import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { paths, routePatterns } from '@app/router/paths';
import { RESULT_COPY } from '@features/roommate';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';

import MatchResultPage from './MatchResultPage';

// 카드 이름은 닉네임 기능 전까지 대체 문구다.
const NAME = '닉네임';

function open(mateId: string) {
  const view = renderWithProviders({
    route: paths.matchResult(mateId),
    routes: [
      { path: routePatterns.matchResult, element: <MatchResultPage /> },
      { path: routePatterns.mateProfile, element: <p>프로필 화면</p> },
      { path: paths.match, element: <p>매칭 탭</p> },
      { path: paths.chats, element: <p>채팅 목록</p> },
      { path: routePatterns.chatRoom, element: <p>채팅방 화면</p> },
    ],
  });
  return { ...view, user: userEvent.setup() };
}

beforeEach(() => {
  setSessionScenario({ session: 'certified' });
});

describe('매칭 성사', () => {
  it('문구·중요 항목 일치·생활 궁합, 채팅 시작은 그 상대의 채팅방으로', async () => {
    const { user } = open('mate-prev-1');
    expect(await screen.findByRole('heading', { name: RESULT_COPY.matchedLine(NAME) })).toBeInTheDocument();
    expect(screen.getByText(RESULT_COPY.matchedSub)).toBeInTheDocument();
    // 상대 중요 항목 3개(취침 2·샤워 2·통화 3) 중 내 설문(취침 3·샤워 2·통화 3)과 같은 것 2개
    expect(screen.getByText('2/3')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: RESULT_COPY.avatarsLabel(NAME) })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: RESULT_COPY.startChat }));
    expect(await screen.findByText('채팅방 화면')).toBeInTheDocument();
  });

  it('채팅방이 목록에 아직 없으면 채팅 목록으로', async () => {
    const { user } = open('mate-prev-3');
    await user.click(await screen.findByRole('button', { name: RESULT_COPY.startChat }));
    expect(await screen.findByText('채팅 목록')).toBeInTheDocument();
  });

  it('최종 확정한 사람도 매칭 성사 모양', async () => {
    open('mate-prev-3');
    expect(await screen.findByRole('heading', { name: RESULT_COPY.matchedLine(NAME) })).toBeInTheDocument();
  });
});

describe('좋아요 보냄', () => {
  it('두 줄 문구, 채팅 시작 없이 돌아가기만', async () => {
    const { user } = open('mate-prev-4');
    expect(await screen.findByRole('heading', { name: `${RESULT_COPY.sentLine1(NAME)}${RESULT_COPY.sentLine2}` })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: RESULT_COPY.startChat })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: RESULT_COPY.back }));
    expect(await screen.findByText('매칭 탭')).toBeInTheDocument();
  });
});

describe('결과를 보여 줄 상태가 아니면 프로필로', () => {
  it.each(['mate-today-1', 'mate-today-2', 'nobody'])('%s', async (mateId) => {
    const { router } = open(mateId);
    expect(await screen.findByText('프로필 화면')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.mateProfile(mateId));
  });
});
