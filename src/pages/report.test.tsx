import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http } from 'msw';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { resetChatMock } from '@test/msw/handlers/chat';
import { ok } from '@test/msw/handlers/envelope';
import { resetMatePostMock } from '@test/msw/handlers/mate-post';
import { getMswReports, resetMswReports } from '@test/msw/handlers/report';
import { mockRecruitmentId } from '@test/msw/fixtures/recruitmentId';
import { server } from '@test/msw/server';
import { renderWithProviders } from '@test/renderWithProviders';

beforeAll(async () => {
  await Promise.all([import('./chat/ChatRoomPage'), import('./mate/MatePage'), import('./match/MateProfilePage')]);
});

beforeEach(() => {
  resetChatMock();
  resetMatePostMock();
  resetMswReports();
});

const MEAL = '밥 모집: 오늘 저녁 학식 같이 드실 분';

function swipe(element: HTMLElement, dx: number, dy = 0) {
  fireEvent.pointerDown(element, { button: 0, clientX: 300, clientY: 100, pointerId: 1 });
  fireEvent.pointerMove(element, { clientX: 300 + dx / 2, clientY: 100 + dy / 2, pointerId: 1 });
  fireEvent.pointerMove(element, { clientX: 300 + dx, clientY: 100 + dy, pointerId: 1 });
  fireEvent.pointerUp(element, { clientX: 300 + dx, clientY: 100 + dy, pointerId: 1 });
}

describe('신고', () => {
  it('매이트: 왼쪽으로 밀어 신고하고 사유를 보낸다. 밀 때 상세는 열리지 않는다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.mate });
    const card = await screen.findByRole('button', { name: MEAL });
    const action = screen.getByRole('button', { name: '모집 글 신고: 오늘 저녁 학식 같이 드실 분' });
    swipe(card, -100);
    fireEvent.click(card);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(action).toHaveStyle({ width: '76px' });

    await user.click(action);
    const dialog = await screen.findByRole('alertdialog', { name: '이 매이트 모집글을 신고하겠습니까?' });
    expect(within(dialog).getByRole('button', { name: '신고하기' })).toBeDisabled();
    await user.type(within(dialog).getByLabelText('신고 사유'), '  허위 모집  ');
    await user.click(within(dialog).getByRole('button', { name: '신고하기' }));

    expect(await screen.findByText('신고가 접수됐어요')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(getMswReports()).toMatchObject([{ userId: 'u-author-1', sourceType: 'RECRUITMENT', sourceId: mockRecruitmentId(1), reason: '허위 모집' }]);
  });

  it.each(['Esc', '바깥 영역', '뒤로가기'])('보내는 중에 %s(으)로 닫아도 뒤로가기는 한 번만 일어난다', async (how) => {
    server.use(http.post('*/api/users/:userId/reports', async () => {
      await delay(200);
      return ok(null, 201);
    }));
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.home });
    await waitFor(() => expect(router.state.initialized).toBe(true));
    await act(() => router.navigate(paths.mate));
    swipe(await screen.findByRole('button', { name: MEAL }), -100);
    await user.click(screen.getByRole('button', { name: '모집 글 신고: 오늘 저녁 학식 같이 드실 분' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.type(within(dialog).getByLabelText('신고 사유'), '허위');
    await user.click(within(dialog).getByRole('button', { name: '신고하기' }));
    // 알림은 2.2초 뒤 사라진다. 닫기 동작이 느려도 놓치지 않게 닫기 전에 찾기 시작하고,
    // 끝난 뒤에는 이미 사라졌을 수 있으니 떴는지만 본다(못 찾으면 찾기가 실패한다).
    const reported = screen.findByText('신고가 접수됐어요');

    if (how === 'Esc') await user.keyboard('{Escape}');
    else if (how === '바깥 영역') await user.click(screen.getByRole('button', { name: '확인창 닫기' }));
    else await act(() => router.navigate(-1));

    expect(await reported).toHaveTextContent('신고가 접수됐어요');
    expect(router.state.location).toMatchObject({ pathname: paths.mate, search: '' });
  });

  it('매이트: 세로로 움직이면 밀리지 않는다', async () => {
    renderWithProviders({ route: paths.mate });
    swipe(await screen.findByRole('button', { name: MEAL }), -30, 80);
    expect(screen.getByRole('button', { name: '모집 글 신고: 오늘 저녁 학식 같이 드실 분' })).toHaveStyle({ width: '0px' });
  });

  it('채팅: 상대 메시지를 꾹 누르면 신고하기가 뜨고, 10분 안에 또 신고하면 서버 안내를 보인다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.chatRoom('2') });
    const report = async (text: string) => {
      fireEvent.pointerDown(await screen.findByText(text), { button: 0, clientX: 10, clientY: 10 });
      // 꾹 누르기 타이머(450ms)를 실제로 기다린다. 기본 대기(src/test/setup.ts, 3초) 안에 들어온다.
      await user.click(await screen.findByRole('menuitem', { name: '신고하기' }));
      const dialog = await screen.findByRole('alertdialog', { name: '이 메시지를 신고하겠습니까?' });
      await user.type(within(dialog).getByLabelText('신고 사유'), '욕설');
      await user.click(within(dialog).getByRole('button', { name: '신고하기' }));
    };
    await report('6시에 로비에서 봬요!');
    await waitFor(() => expect(getMswReports()).toMatchObject([{ userId: 'u-minji', sourceType: 'CHAT_MESSAGE', sourceId: '8', reason: '욕설' }]));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());

    await report('다들 오늘 학식 메뉴 보셨어요? 돈까스래요');
    expect(await screen.findByRole('alert')).toHaveTextContent('동일한 사용자는 10분 이내에 다시 신고할 수 없습니다.');
  });

  it('채팅: 짧게 누르거나 내 메시지를 누르면 메뉴가 뜨지 않는다', async () => {
    renderWithProviders({ route: paths.chatRoom('2') });
    const other = await screen.findByText('6시에 로비에서 봬요!');
    fireEvent.pointerDown(other, { button: 0 });
    fireEvent.pointerUp(other);
    fireEvent.pointerDown(screen.getByText('저도 갈게요!'), { button: 0 });
    await new Promise((resolve) => { setTimeout(resolve, 600); });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('매칭 프로필: 머리글 신고 버튼으로 신고한다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.mateProfile('mate-today-1') });
    await user.click(await screen.findByRole('button', { name: '프로필 신고' }));
    const dialog = await screen.findByRole('alertdialog', { name: '이 프로필을 신고하겠습니까?' });
    await user.type(within(dialog).getByLabelText('신고 사유'), '사칭');
    await user.click(within(dialog).getByRole('button', { name: '신고하기' }));
    await waitFor(() => expect(getMswReports()).toMatchObject([{ userId: 'mate-today-1', sourceType: 'MATCHING_PROFILE', sourceId: 'mate-today-1', reason: '사칭' }]));
  });
});
