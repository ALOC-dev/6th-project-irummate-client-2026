import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { createServerChatFixtures, getChatMockReadCursor, resetChatMock } from '@test/msw/handlers/chat';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';

// 화면은 지연 로딩이라 처음 불러오는 시간이 첫 테스트의 대기 시간에 들어가지 않게 먼저 불러 둔다.
beforeAll(async () => {
  await Promise.all([import('./ChatRoomPage'), import('./ChatListPage')]);
});

describe('ChatRoomPage', () => {
  beforeEach(() => resetChatMock());

  it('다른 채팅방으로 이동하면 이전 방의 메시지를 초기화한다', async () => {
    // 인증 안내(useSession)가 있어 인증 Provider와 실제 라우트로 그린다. 세션 기본값은 인증 완료다.
    const { router } = renderWithProviders({ route: paths.chatRoom('1') });
    expect(await screen.findByText('안녕하세요! 매칭돼서 반가워요')).toBeInTheDocument();

    await act(() => router.navigate(paths.chatRoom('4')));

    expect(await screen.findByRole('heading', { name: '태린' })).toBeInTheDocument();
    expect(screen.getByText('내일 오후에 시간 괜찮아요?')).toBeInTheDocument();
    expect(screen.queryByText('안녕하세요! 매칭돼서 반가워요')).not.toBeInTheDocument();
  });

  it('세션의 사용자 번호로 내가 보낸 메시지를 오른쪽에 둔다', async () => {
    renderWithProviders({ route: paths.chatRoom('1') });
    const mine = await screen.findByText('저도요! 생활 패턴이 많이 비슷하더라고요');
    expect(mine.parentElement).toHaveClass('justify-end');
  });

  it('매칭 방에는 최종 확정 패널을 붙이고, 확정하면 방 정보를 다시 받아 기다림으로 바꾼다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.chatRoom('1') });
    const panel = await screen.findByRole('region', { name: '룸메이트 확정' });
    expect(panel).toHaveTextContent('룸메이트로 확정할까요?');

    await user.click(within(panel).getByRole('button', { name: '확정하기' }));
    const sheet = await screen.findByRole('dialog', { name: '지아님을 룸메이트로 확정할까요?' });
    await user.click(within(sheet).getByRole('button', { name: '확정하기' }));

    await waitFor(() => expect(screen.getByRole('region', { name: '룸메이트 확정' })).toHaveTextContent('상대의 확정을 기다리고 있어요'));
  });

  it('매이트 방에는 확정 패널이 없다', async () => {
    renderWithProviders({ route: paths.chatRoom('2') });
    expect(await screen.findByRole('heading', { name: '오늘 저녁 학식 같이 드실 분' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '룸메이트 확정' })).not.toBeInTheDocument();
  });

  // 서버는 정지 등으로 매칭을 정리할 때 확정된 매칭은 두고 채팅방만 닫는다. 그래도 연락처는 볼 수 있어야 한다.
  it('닫힌 방이라도 둘 다 확정했으면 연락처 보기 패널을 남기고, 확정 전이면 패널을 숨긴다', async () => {
    const seed = createServerChatFixtures();
    seed.rooms = seed.rooms.map((room) => {
      if (room.roomId === 4) return { ...room, partnerId: 'mate-prev-3', status: 'CLOSED', matchStatus: 'FINAL_CONFIRMED', confirmedByMe: true, canConfirm: false };
      if (room.roomId === 1) return { ...room, status: 'CLOSED' };
      return room;
    });
    resetChatMock(seed);
    const { router } = renderWithProviders({ route: paths.chatRoom('4') });
    const panel = await screen.findByRole('region', { name: '룸메이트 확정' });
    expect(within(panel).getByRole('button', { name: '연락처 보기' })).toBeInTheDocument();

    await act(() => router.navigate(paths.chatRoom('1')));
    expect(await screen.findByRole('heading', { name: '지아' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '룸메이트 확정' })).not.toBeInTheDocument();
  });
});

describe('기숙사 인증 전 채팅', () => {
  beforeEach(() => resetChatMock());

  it.each([
    ['uncertified', '기숙사 인증이 필요해요'],
    ['pending', '기숙사 인증을 확인하고 있어요'],
  ] as const)('%s이면 매칭방 대신 안내를 띄우고, 대화를 읽음 처리하지 않는다', async (session, title) => {
    setSessionScenario({ session });
    const before = getChatMockReadCursor(1);
    const { router } = renderWithProviders({ route: paths.chatRoom('1') });

    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^CH-02 / })).toBeInTheDocument();
    expect(screen.queryByLabelText('메시지')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '룸메이트 확정' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '기숙사 인증하기' }) !== null).toBe(session === 'uncertified');

    await userEvent.click(screen.getByRole('button', { name: '뒤로' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.chats));
    expect(getChatMockReadCursor(1)).toBe(before);
  });

  it('매이트 방과 이룸봇은 인증 없이도 연다', async () => {
    setSessionScenario({ session: 'uncertified' });
    const { router } = renderWithProviders({ route: paths.chatRoom('2') });
    expect(await screen.findByText('6시에 로비에서 봬요!')).toBeInTheDocument();

    await act(() => router.navigate(paths.chatRoom('bot')));
    expect(await screen.findByRole('heading', { name: '이룸봇' })).toBeInTheDocument();
  });

  it('목록에서 매칭방의 미리보기와 안 읽은 수를 가리고, 매이트 방은 그대로 보인다', async () => {
    setSessionScenario({ session: 'uncertified' });
    renderWithProviders({ route: paths.chats });

    const jia = await screen.findByRole('button', { name: '매칭 채팅 지아' });
    expect(jia).toHaveTextContent('기숙사 인증 후 이용할 수 있어요');
    expect(screen.queryByText('혹시 입사 전에 한 번 만나볼래요?')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '매이트 채팅 오늘 저녁 학식 같이 드실 분, 안 읽은 메시지 2개' })).toBeInTheDocument();
  });
});
