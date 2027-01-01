import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { createServerChatFixtures, resetChatMock } from '@test/msw/handlers/chat';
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

describe('기숙사 인증과 채팅', () => {
  beforeEach(() => resetChatMock());

  it.each(['uncertified', 'pending'] as const)('%s이어도 열린 매칭방은 그대로 쓰고, 새 확정만 막는다', async (session) => {
    setSessionScenario({ session });
    renderWithProviders({ route: paths.chatRoom('1') });

    expect(await screen.findByLabelText('메시지')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '지아' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '확정하기' })).not.toBeInTheDocument();
    expect(screen.queryByText('기숙사 인증이 필요해요')).not.toBeInTheDocument();
  });

  it('인증 전에도 목록에서 매칭방의 미리보기를 보인다', async () => {
    setSessionScenario({ session: 'uncertified' });
    renderWithProviders({ route: paths.chats });

    expect(await screen.findByText('혹시 입사 전에 한 번 만나볼래요?')).toBeInTheDocument();
  });

  it('이룸봇 첫 질문 전에 국외이전 동의서 원문을 보이고, 직접 체크해야 보낸다', async () => {
    const user = userEvent.setup();
    setSessionScenario({ session: 'uncertified' });
    renderWithProviders({ route: paths.chatRoom('bot') });
    await user.type(await screen.findByLabelText('메시지'), '통금이 언제야?');
    await user.click(screen.getByRole('button', { name: '메시지 보내기' }));

    const sheet = await screen.findByRole('dialog', { name: 'AI FAQ 질문 개인정보 국외이전 동의' });
    expect(within(sheet).getByText(/OpenAI OpCo/)).toBeInTheDocument();
    const send = within(sheet).getByRole('button', { name: '동의하고 보내기' });
    expect(send).toBeDisabled();
    await user.click(within(sheet).getByRole('checkbox', { name: /질문에 포함된 개인정보를 OpenAI에 국외이전하는 데 동의합니다/ }));
    await user.click(send);
    expect(await screen.findByText('아직 그 질문은 잘 모르겠어요. 생활관 행정실로 문의해 주세요.')).toBeInTheDocument();
  });
});
