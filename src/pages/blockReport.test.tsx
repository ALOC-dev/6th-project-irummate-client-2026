import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { BLOCK_REPORT_REASON } from '@features/report';
import { getMswBlocks } from '@test/msw/handlers/block';
import { resetChatMock } from '@test/msw/handlers/chat';
import { fail } from '@test/msw/handlers/envelope';
import { getMswReports, resetMswReports } from '@test/msw/handlers/report';
import { server } from '@test/msw/server';
import { renderWithProviders } from '@test/renderWithProviders';

// 차단만 해도 운영팀이 알 수 있게 신고가 한 건 함께 남는다(App Store 심사 지침 1.2).
const JIA = 'mate-prev-1';

beforeAll(async () => {
  await Promise.all([import('./chat/ChatRoomPage'), import('./chat/ChatListPage'), import('./match/MateProfilePage')]);
});

beforeEach(() => {
  window.localStorage.clear();
  resetChatMock();
  resetMswReports();
});

async function openRoom(name: RegExp) {
  const user = userEvent.setup();
  renderWithProviders({ route: paths.chats });
  await user.click(await screen.findByRole('button', { name }));
  // 방 화면이 뜰 때까지 기다린다. 넘어가기 전이면 목록 미리보기에 같은 글자가 있어 그쪽을 잡는다.
  await screen.findByRole('heading', { name: 'CH-02 채팅방' });
  return user;
}

async function blockJiaFromRoomMenu() {
  const user = await openRoom(/^매칭 채팅 지아/);
  await user.click(await screen.findByRole('button', { name: '더보기' }));
  await user.click(within(await screen.findByRole('dialog', { name: '채팅방 메뉴' })).getByRole('button', { name: '차단하기' }));
  await user.click(within(await screen.findByRole('dialog', { name: '지아 님을 차단할까요?' })).getByRole('button', { name: '차단하기' }));
}

describe('차단하면 신고도 함께 남긴다', () => {
  it('1:1 방 더보기에서 차단하면 상대 프로필 신고가 남는다', async () => {
    await blockJiaFromRoomMenu();
    await screen.findByRole('alertdialog', { name: '지아 님을 차단했어요' });
    await waitFor(() =>
      expect(getMswReports()).toMatchObject([{ userId: JIA, sourceType: 'MATCHING_PROFILE', sourceId: JIA, reason: BLOCK_REPORT_REASON }]),
    );
  });

  it('단체방 메시지에서 차단하면 그 메시지 신고가 남는다', async () => {
    const user = await openRoom(/^매이트 채팅 오늘 저녁 학식/);
    // 꾹 누르기 타이머(450ms) 없이 바로 열리는 메뉴 키로 연다(block.test와 같음).
    fireEvent.contextMenu(await screen.findByText('6시에 로비에서 봬요!'));
    // 병렬 실행에서 방 화면이 늦게 그려지면 기본 대기(1초)를 넘길 수 있어 report.test와 같이 길게 둔다.
    await user.click(await screen.findByRole('menuitem', { name: '차단하기' }, { timeout: 3000 }));
    await user.click(within(await screen.findByRole('dialog', { name: '이 사용자를 차단할까요?' })).getByRole('button', { name: '차단하기' }));
    await screen.findByText('이 사용자를 차단했어요');
    await waitFor(() => expect(getMswReports()).toHaveLength(1));
    expect(getMswReports()[0]).toMatchObject({ sourceType: 'CHAT_MESSAGE', reason: BLOCK_REPORT_REASON });
    expect(getMswReports()[0]?.sourceId).toEqual(expect.any(String));
  });

  it('매칭 프로필에서 차단하면 그 프로필 신고가 남는다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.match });
    await waitFor(() => expect(router.state.initialized).toBe(true));
    await act(() => router.navigate(paths.mateProfile('mate-today-1')));
    await user.click(await screen.findByRole('button', { name: '차단하기' }));
    await user.click(within(await screen.findByRole('dialog', { name: /차단할까요\?$/ })).getByRole('button', { name: '차단하기' }));
    await waitFor(() =>
      expect(getMswReports()).toMatchObject([{ userId: 'mate-today-1', sourceType: 'MATCHING_PROFILE', sourceId: 'mate-today-1' }]),
    );
  });

  it('신고가 거절돼도(10분 안 재신고) 차단은 되고 오류를 보이지 않는다', async () => {
    server.use(http.post('*/api/users/:userId/reports', () => fail(409, 'DUPLICATE_REPORT', '동일한 사용자는 10분 이내에 다시 신고할 수 없습니다.')));
    await blockJiaFromRoomMenu();
    expect(await screen.findByRole('alertdialog', { name: '지아 님을 차단했어요' })).toBeInTheDocument();
    expect(getMswBlocks()).toMatchObject([{ userId: JIA }]);
    expect(screen.queryByText(/10분 이내/)).not.toBeInTheDocument();
  });
});
