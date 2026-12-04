import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { resetChatMock } from '@test/msw/handlers/chat';
import { renderWithProviders } from '@test/renderWithProviders';

describe('ChatRoomPage', () => {
  beforeEach(() => resetChatMock());

  it('다른 채팅방으로 이동하면 이전 방의 메시지를 초기화한다', async () => {
    // 심사 중 안내(useSession)가 있어 인증 Provider와 실제 라우트로 그린다. 세션 기본값은 인증 완료다.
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
});
