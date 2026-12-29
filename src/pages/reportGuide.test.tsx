import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { resetChatMock } from '@test/msw/handlers/chat';
import { resetMatePostMock } from '@test/msw/handlers/mate-post';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';

beforeAll(async () => {
  await Promise.all([import('./chat/ChatRoomPage'), import('./mate/MatePage'), import('./my/MyPage')]);
});

beforeEach(() => {
  window.localStorage.clear();
  resetChatMock();
  resetMatePostMock();
  setSessionScenario({ session: 'certified' });
});

const SWIPE = '카드를 왼쪽으로 밀어 보세요';
const PRESS = '메시지를 꾹 눌러 보세요';
const gone = (text: string) => waitFor(() => expect(screen.queryByText(text)).not.toBeInTheDocument());

describe('신고 방법 안내', () => {
  it('MY 카드를 누르면 세 가지 방법이 열리고 닫힌다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.my });
    await user.click(await screen.findByRole('button', { name: /글과 메시지 신고 방법/ }));
    const sheet = await screen.findByRole('dialog', { name: '신고는 이렇게 해요' });
    expect(within(sheet).getAllByRole('listitem')).toHaveLength(3);
    await user.click(within(sheet).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('매이트 힌트는 카드를 밀면 사라지고, 다시 들어와도 나오지 않는다', async () => {
    const first = renderWithProviders({ route: paths.mate });
    expect(await screen.findByText(SWIPE)).toBeInTheDocument();
    const card = screen.getByRole('button', { name: '밥 모집: 오늘 저녁 학식 같이 드실 분' });
    fireEvent.pointerDown(card, { button: 0, clientX: 300, clientY: 100 });
    fireEvent.pointerMove(card, { clientX: 250, clientY: 100 });
    fireEvent.pointerMove(card, { clientX: 200, clientY: 100 });
    fireEvent.pointerUp(card);
    await gone(SWIPE);
    first.unmount();

    renderWithProviders({ route: paths.mate });
    await screen.findByRole('button', { name: '밥 모집: 오늘 저녁 학식 같이 드실 분' });
    expect(screen.queryByText(SWIPE)).not.toBeInTheDocument();
  });

  it('채팅 힌트는 최근 상대 메시지에 붙고, 꾹 누른 메뉴를 닫으면 사라진다. 매이트 힌트와 따로 기억한다', async () => {
    const chat = renderWithProviders({ route: paths.chatRoom('2') });
    expect(await screen.findByText(PRESS)).toBeInTheDocument();
    fireEvent.contextMenu(screen.getByText('6시에 로비에서 봬요!'));
    expect(await screen.findByRole('menuitem', { name: '신고하기' })).toBeInTheDocument();
    expect(screen.getByText(PRESS)).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    await gone(PRESS);
    chat.unmount();

    renderWithProviders({ route: paths.mate });
    expect(await screen.findByText(SWIPE)).toBeInTheDocument();
  });

  it('닫기 버튼으로도 사라진다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.mate });
    await screen.findByText(SWIPE);
    await user.click(screen.getByRole('button', { name: '신고 방법 안내 닫기' }));
    await gone(SWIPE);
  });
});
