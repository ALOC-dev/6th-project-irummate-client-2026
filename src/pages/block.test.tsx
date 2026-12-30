import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { getMswBlocks, resetMswBlocks } from '@test/msw/handlers/block';
import { resetChatMock } from '@test/msw/handlers/chat';
import { fail } from '@test/msw/handlers/envelope';
import { resetMatePostMock } from '@test/msw/handlers/mate-post';
import { getMswReports, resetMswReports } from '@test/msw/handlers/report';
import { server } from '@test/msw/server';
import { renderWithProviders } from '@test/renderWithProviders';

const JIA = 'mate-prev-1';
const jia = { userId: JIA, nickname: '지아', withdrawn: false, createdAt: '2026-12-29T10:00:00' };

beforeAll(async () => {
  await Promise.all([import('./chat/ChatRoomPage'), import('./chat/ChatListPage'), import('./mate/MatePage'), import('./match/MateProfilePage'), import('./my/BlockedUsersPage')]);
});

beforeEach(() => {
  window.localStorage.clear();
  resetChatMock();
  resetMatePostMock();
  resetMswReports();
});

async function openRoomFromList(name: RegExp) {
  const user = userEvent.setup();
  const view = renderWithProviders({ route: paths.chats });
  await user.click(await screen.findByRole('button', { name }));
  // 방 화면이 뜰 때까지 기다린다. 넘어가기 전이면 목록 미리보기에 같은 글자가 있어 그쪽을 잡는다.
  await screen.findByRole('heading', { name: 'CH-02 채팅방' });
  return { user, ...view };
}

async function blockJiaFromRoom() {
  const view = await openRoomFromList(/^매칭 채팅 지아/);
  await view.user.click(await screen.findByRole('button', { name: '더보기' }));
  await view.user.click(within(await screen.findByRole('dialog', { name: '채팅방 메뉴' })).getByRole('button', { name: '차단하기' }));
  await view.user.click(within(await screen.findByRole('dialog', { name: '지아 님을 차단할까요?' })).getByRole('button', { name: '차단하기' }));
  return { ...view, prompt: await screen.findByRole('alertdialog', { name: '지아 님을 차단했어요' }) };
}

// 메시지 메뉴를 연다. 꾹 누르기(450ms 타이머)는 report.test가 확인하므로, 여기서는 타이머 없이 바로 열리는 메뉴 키(contextmenu)로 연다.
function openMessageMenu(element: HTMLElement) {
  fireEvent.contextMenu(element);
}

describe('차단', () => {
  it('1:1 방 더보기에서 차단하면 목록으로 나가 방도 지울지 묻고, 지우면 목록에서 사라진다', async () => {
    const { user, router, prompt } = await blockJiaFromRoom();
    expect(router.state.location).toMatchObject({ pathname: paths.chats, search: '' });
    expect(getMswBlocks()).toMatchObject([{ userId: JIA }]);
    await user.click(within(prompt).getByRole('button', { name: '지우기' }));
    expect(await screen.findByText('채팅방을 지웠어요')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: /매칭 채팅 지아/ })).not.toBeInTheDocument());
  });

  it('남겨 두면 읽기와 신고만 되고, 더보기에서 나중에 지울 수 있다', async () => {
    const { user, prompt } = await blockJiaFromRoom();
    await user.click(within(prompt).getByRole('button', { name: '남겨두기' }));
    const row = await screen.findByRole('button', { name: '매칭 채팅 지아' });
    expect(row).toHaveTextContent('차단한 사용자예요');
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());

    await user.click(row);
    expect(await screen.findByText('차단한 사용자와는 대화할 수 없어요')).toBeInTheDocument();
    expect(screen.queryByLabelText('메시지')).not.toBeInTheDocument();
    openMessageMenu(await screen.findByText('저도 11시면 불 꺼요 :)'));
    expect(within(await screen.findByRole('menu')).getAllByRole('menuitem')).toHaveLength(1);
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: '더보기' }));
    await user.click(await screen.findByRole('button', { name: '목록에서 지우기' }));
    expect(await screen.findByRole('button', { name: /매칭 채팅 태린/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /매칭 채팅 지아/ })).not.toBeInTheDocument();
  });

  it('차단을 풀면 지웠던 방이 다시 보인다', async () => {
    window.localStorage.setItem('irummate.hiddenChats.msw-user-1', JSON.stringify([JIA]));
    renderWithProviders({ route: paths.chats });
    expect(await screen.findByRole('button', { name: /매칭 채팅 지아/ })).toBeInTheDocument();
  });

  it('단체방에서는 메시지를 꾹 눌러 차단하고, 방에 머물며 그 사람의 메시지를 접는다', async () => {
    const { user, router } = await openRoomFromList(/^매이트 채팅 오늘 저녁 학식/);
    expect(screen.queryByRole('button', { name: '더보기' })).not.toBeInTheDocument();
    openMessageMenu(await screen.findByText('6시에 로비에서 봬요!'));
    // 병렬 실행에서 방 화면이 늦게 그려지면 기본 대기(1초)를 넘길 수 있어 report.test와 같이 길게 둔다.
    await user.click(await screen.findByRole('menuitem', { name: '차단하기' }, { timeout: 3000 }));
    await user.click(within(await screen.findByRole('dialog', { name: '이 사용자를 차단할까요?' })).getByRole('button', { name: '차단하기' }));

    expect(await screen.findByText('이 사용자를 차단했어요')).toBeInTheDocument();
    const folded = await screen.findAllByText('차단한 사용자의 메시지예요');
    expect(folded).toHaveLength(2);
    expect(screen.getByText('오 좋네요')).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: paths.chatRoom('2'), search: '' });
    await user.click(folded[1]!);
    expect(screen.getByText('6시에 로비에서 봬요!')).toBeInTheDocument();
  });

  it('매칭 프로필에서 차단하면 매칭 탭으로 돌아가고, 뒤로 가도 프로필이 다시 열리지 않는다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.match });
    await waitFor(() => expect(router.state.initialized).toBe(true));
    await act(() => router.navigate(paths.mateProfile('mate-today-1')));
    await user.click(await screen.findByRole('button', { name: '차단하기' }));
    await user.click(within(await screen.findByRole('dialog', { name: /차단할까요\?$/ })).getByRole('button', { name: '차단하기' }));
    expect(await screen.findByText(/님을 차단했어요$/)).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: paths.match, search: '' });
    expect(getMswBlocks()).toMatchObject([{ userId: 'mate-today-1' }]);
  });

  it('신고하면서 차단을 고르면 둘 다 보내고, 그 사람의 모집 글이 사라진다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.mate });
    await screen.findByRole('button', { name: '밥 모집: 오늘 저녁 학식 같이 드실 분' });
    await user.click(screen.getByRole('button', { name: '모집 글 신고: 오늘 저녁 학식 같이 드실 분' }));
    const dialog = await screen.findByRole('alertdialog');
    const option = within(dialog).getByRole('checkbox', { name: '이 사용자도 차단하기' });
    expect(option).not.toBeChecked();
    await user.click(option);
    await user.type(within(dialog).getByLabelText('신고 사유'), '도배');
    await user.click(within(dialog).getByRole('button', { name: '신고하기' }));
    expect(await screen.findByText('신고하고 차단했어요')).toBeInTheDocument();
    expect(getMswReports()).toHaveLength(1);
    await waitFor(() => expect(screen.queryByRole('button', { name: '밥 모집: 오늘 저녁 학식 같이 드실 분' })).not.toBeInTheDocument());
  });

  it('신고는 됐는데 차단만 실패하면 나눠 알린다', async () => {
    server.use(http.post('*/api/users/:userId/block', () => fail(500, 'INTERNAL', '서버 오류')));
    const user = userEvent.setup();
    renderWithProviders({ route: paths.mate });
    await user.click(await screen.findByRole('button', { name: '모집 글 신고: 오늘 저녁 학식 같이 드실 분' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('checkbox'));
    await user.type(within(dialog).getByLabelText('신고 사유'), '도배');
    await user.click(within(dialog).getByRole('button', { name: '신고하기' }));
    expect(await screen.findByText('신고는 접수됐지만 차단하지 못했어요')).toBeInTheDocument();
  });

  it('차단하지 못하면 시트에 서버 안내를 보이고 그대로 둔다', async () => {
    server.use(http.post('*/api/users/:userId/block', () => fail(404, 'USER_NOT_FOUND', '존재하지 않는 사용자입니다.')));
    const { user } = await openRoomFromList(/^매칭 채팅 지아/);
    await user.click(await screen.findByRole('button', { name: '더보기' }));
    await user.click(await screen.findByRole('button', { name: '차단하기' }));
    const sheet = await screen.findByRole('dialog', { name: '지아 님을 차단할까요?' });
    await user.click(within(sheet).getByRole('button', { name: '차단하기' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('존재하지 않는 사용자입니다.');
  });
});

describe('차단한 사용자 목록', () => {
  it('MY에서 들어가 차단을 푼다. 탈퇴한 사용자는 이름 대신 안내를 보인다', async () => {
    resetMswBlocks([jia, { ...jia, userId: 'gone', nickname: null, withdrawn: true }]);
    const user = userEvent.setup();
    renderWithProviders({ route: paths.my });
    await user.click(await screen.findByRole('button', { name: '차단한 사용자' }));
    expect(await screen.findByText('탈퇴한 사용자')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '지아 차단 해제' }));
    await user.click(within(await screen.findByRole('alertdialog', { name: '지아 님의 차단을 풀까요?' })).getByRole('button', { name: '해제하기' }));
    expect(await screen.findByText('차단을 풀었어요')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: '지아 차단 해제' })).not.toBeInTheDocument());
    expect(getMswBlocks()).toHaveLength(1);
  });

  it('비어 있거나 불러오지 못하면 안내를 보인다', async () => {
    const { unmount } = renderWithProviders({ route: paths.blockedUsers });
    expect(await screen.findByText('차단한 사용자가 없어요')).toBeInTheDocument();
    unmount();
    server.use(http.get('*/api/users/blocks', () => fail(400, 'INVALID_INPUT', '오류')));
    renderWithProviders({ route: paths.blockedUsers });
    expect(await screen.findByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });
});
