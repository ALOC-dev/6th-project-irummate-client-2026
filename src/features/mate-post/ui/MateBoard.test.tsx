import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { fail } from '@test/msw/handlers/envelope';
import { mockRecruitmentId } from '@test/msw/fixtures/recruitmentId';
import { createServerRecruitmentFixtures, getMatePostMock, resetMatePostMock } from '@test/msw/handlers/mate-post';
import { server } from '@test/msw/server';
import { renderWithQuery } from '@test/renderWithQuery';

import { MateBoard } from './MateBoard';

async function renderBoard(initialEntry = '/mate') {
  const view = renderWithQuery([
    { path: paths.mate, element: <MateBoard /> },
    { path: paths.chats, element: <h1>채팅 화면</h1> },
  ], initialEntry);
  await screen.findByText(/^(모집|저장한) 글 \d+개$/);
  await waitFor(() => expect(screen.queryByText('모집 글을 불러오는 중이에요')).not.toBeInTheDocument());
  return view;
}

type User = ReturnType<typeof userEvent.setup>;

// 윈도우의 jsdom은 느려서 이 파일이 5초 기본 제한을 넘곤 했다. 그래서
// - 동작 사이에 기다리지 않는다(delay: null). 이 파일은 가짜 시계를 쓰지 않아 안전하다.
// - 작성 창 안의 요소는 작성 창(dialog) 안에서만 찾는다. getByRole은 범위 안의 모든 요소를 훑는다.
// - 한 글자씩 치는 user.type 대신 눌러서 붙여 넣는다.
function setupUser() {
  return userEvent.setup({ delay: null });
}

async function fill(user: User, scope: HTMLElement, label: string, text: string) {
  await user.click(within(scope).getByLabelText(label));
  await user.paste(text);
}

async function pickDate(user: User, scope: HTMLElement, field: string, day: number) {
  await user.click(within(scope).getByRole('button', { name: new RegExp(`^${field}`) }));
  const panel = within(scope).getByRole('group', { name: `${field} 고르기` });
  await user.click(within(panel).getByRole('button', { name: '다음 달' }));
  await user.click(within(panel).getByRole('button', { name: new RegExp(`월 ${day}일$`) }));
}

describe('MateBoard', () => {
  beforeEach(() => resetMatePostMock());

  it('초안 구성대로 헤더·카테고리·정렬·모집 글을 보여준다', async () => {
    await renderBoard();
    expect(screen.getByRole('heading', { name: '매이트' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '검색' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '채팅' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '밥' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('tab', { name: '최신순' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('모집 글 5개')).toBeInTheDocument();
    expect(screen.queryByText('휴지 30롤 공구 (마감)')).not.toBeInTheDocument();
    // 열기 버튼은 카드 전체를 덮는 빈 버튼이므로, 카드 내용은 그 버튼의 부모(카드)에서 찾는다.
    const water = screen.getByRole('button', { name: '공동구매 모집: 생수 2L 24병 나눠 사요' }).parentElement as HTMLElement;
    expect(within(water).getByText('1인 3,200원')).toBeInTheDocument();
    expect(within(water).getByText('5/6명')).toBeInTheDocument();
  });

  it('맨 위에서 아래로 당겼다 놓으면 목록을 다시 받는다', async () => {
    await renderBoard();
    const title = '주말 한강 러닝 크루 모집';
    expect(screen.getByText(title)).toBeInTheDocument();
    server.use(http.get('*/api/recruitments', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    const target = screen.getByText(title);
    fireEvent.touchStart(target, { touches: [{ clientX: 200, clientY: 200 }] });
    fireEvent.touchMove(target, { touches: [{ clientX: 200, clientY: 360 }] });
    fireEvent.touchEnd(target, { touches: [] });
    expect(await screen.findByText('모집 글을 불러오지 못했어요')).toBeInTheDocument();
  });

  it('북마크하면 즐겨찾기만 보기에 남는다', async () => {
    const user = setupUser();
    await renderBoard();
    await user.click(screen.getByRole('button', { name: '즐겨찾기에 저장: 주말 한강 러닝 크루 모집' }));
    expect(screen.getByRole('status')).toHaveTextContent('즐겨찾기에 저장했어요');
    await waitFor(() => expect(getMatePostMock().find((post) => post.recruitmentId === mockRecruitmentId(3))?.bookmarked).toBe(true));
    await user.click(screen.getByRole('button', { name: '즐겨찾기만 보기' }));
    expect(await screen.findByText('저장한 글 1개')).toBeInTheDocument();
    expect(screen.getByText('주말 한강 러닝 크루 모집')).toBeInTheDocument();
  });

  it('저장한 글이 없으면 안내한다', async () => {
    await renderBoard();
    await setupUser().click(screen.getByRole('button', { name: '즐겨찾기만 보기' }));
    expect(await screen.findByText('저장한 모집 글이 없어요')).toBeInTheDocument();
  });

  it('게시글 쿼리로 상세 시트를 열고 참여한다', async () => {
    const user = setupUser();
    await renderBoard(paths.matePost(mockRecruitmentId(1)));
    const sheet = screen.getByRole('dialog', { name: '오늘 저녁 학식 같이 드실 분' });
    expect(within(sheet).getByText('생활관 1층 로비')).toBeInTheDocument();
    expect(within(sheet).getByText('2 / 4명')).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: '참여하기' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('status')).toHaveTextContent('참여했어요! 단체 채팅방이 열렸어요');
    expect(await screen.findByText('참여 중')).toBeInTheDocument();
    expect(getMatePostMock().find((post) => post.recruitmentId === mockRecruitmentId(1))).toMatchObject({ participating: 'JOINED', nowParticipants: 3 });
  });

  it('작성 오버레이에서 서버에 모집 글을 올린다', async () => {
    const user = setupUser();
    await renderBoard();
    await user.click(screen.getByRole('button', { name: '모집하기' }));
    const form = screen.getByRole('dialog', { name: '모집 글 작성' });
    await fill(user, form, '모집 제목', '같이 산책해요');
    await fill(user, form, '모집 내용', '저녁에 가볍게 걸어요.');
    await fill(user, form, '만날 장소', '생활관 로비');
    // 날짜만 고르면 기본 시각(다음 정시)이 들어간다. 날짜에 상관없이 통과하도록 다음 달에서 고르고,
    // 마감(14일)이 활동(15일)보다 빠르도록 한다.
    await pickDate(user, form, '활동 일시', 15);
    await pickDate(user, form, '모집 마감 일시', 14);
    expect(within(form).getByRole('button', { name: /^활동 일시 .*\d{2}:\d{2}$/ })).toBeInTheDocument();
    expect(within(form).getByRole('button', { name: /^모집 마감 일시 .*\d{2}:\d{2}$/ })).toBeInTheDocument();

    await user.click(within(form).getByRole('button', { name: '모집 글 올리기' }));
    expect(await screen.findByText('모집 글을 올렸어요')).toBeInTheDocument();
    expect(getMatePostMock()[0]).toMatchObject({ title: '같이 산책해요', place: '생활관 로비', maxParticipants: 2, participating: 'MINE' });
    await user.click(await screen.findByRole('button', { name: '밥 모집: 같이 산책해요' }));
    expect(screen.getByRole('dialog', { name: '같이 산책해요' })).toBeInTheDocument();
  }, 15_000); // 동작이 많은 테스트라 느린 컴퓨터(윈도우)에서도 시간 초과가 나지 않도록 여유를 둔다.

  it('작성을 닫으면 입력한 초안을 초기화한다', async () => {
    const user = setupUser();
    await renderBoard();
    await user.click(screen.getByRole('button', { name: '모집하기' }));
    await fill(user, screen.getByRole('dialog', { name: '모집 글 작성' }), '모집 제목', '남으면 안 되는 제목');
    await user.click(screen.getByRole('button', { name: '닫기' }));
    await user.click(screen.getByRole('button', { name: '모집하기' }));
    expect(screen.getByLabelText('모집 제목')).toHaveValue('');
  });

  it('목록에 없는 글도 주소로 바로 열 수 있다(알림에서 들어온 경우)', async () => {
    resetMatePostMock([
      ...createServerRecruitmentFixtures(),
      { ...createServerRecruitmentFixtures()[0]!, recruitmentId: mockRecruitmentId(77), title: '숨겨진 글', visibility: 'HIDDEN' },
    ]);
    await renderBoard(paths.matePost(mockRecruitmentId(77)));
    expect(await screen.findByRole('dialog', { name: '숨겨진 글' })).toBeInTheDocument();
  });

  it('참여하지 못하면 서버가 알려 준 이유를 보여 주고 시트를 그대로 둔다', async () => {
    server.use(http.post('*/api/recruitments/:id/participants', () => fail(409, 'RECRUITMENT_NOT_JOINABLE', '참여할 수 없는 모집입니다.')));
    const user = setupUser();
    await renderBoard(paths.matePost(mockRecruitmentId(1)));
    await user.click(screen.getByRole('button', { name: '참여하기' }));
    expect(await screen.findByText('참여할 수 없는 모집입니다.')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '오늘 저녁 학식 같이 드실 분' })).toBeInTheDocument();
  });

  it('올리지 못하면 작성 창과 입력을 그대로 둔다', async () => {
    server.use(http.post('*/api/recruitments', () => fail(400, 'INVALID_RECRUITMENT_PERIOD', '활동 일시를 다시 확인해 주세요.')));
    const user = setupUser();
    await renderBoard();
    await user.click(screen.getByRole('button', { name: '모집하기' }));
    const form = screen.getByRole('dialog', { name: '모집 글 작성' });
    await fill(user, form, '모집 제목', '같이 산책해요');
    await fill(user, form, '만날 장소', '생활관 로비');
    await pickDate(user, form, '활동 일시', 15);
    await pickDate(user, form, '모집 마감 일시', 14);
    await user.click(within(form).getByRole('button', { name: '모집 글 올리기' }));
    expect(await screen.findByText('활동 일시를 다시 확인해 주세요.')).toBeInTheDocument();
    expect(within(screen.getByRole('dialog', { name: '모집 글 작성' })).getByLabelText('모집 제목')).toHaveValue('같이 산책해요');
  }, 15_000);

  it('공동구매는 예상 비용을 넣어야 올릴 수 있다', async () => {
    const user = setupUser();
    await renderBoard();
    await user.click(screen.getByRole('button', { name: '모집하기' }));
    const form = screen.getByRole('dialog', { name: '모집 글 작성' });
    await user.click(within(form).getByRole('button', { name: '공동구매' }));
    await fill(user, form, '모집 제목', '라면 박스 나눠요');
    await pickDate(user, form, '수령·나눔 일시', 15);
    await pickDate(user, form, '모집 마감 일시', 14);
    expect(within(form).getByRole('button', { name: '모집 글 올리기' })).toBeDisabled();
    await fill(user, form, '예상 비용', '24000');
    await user.click(within(form).getByRole('button', { name: '모집 글 올리기' }));
    await waitFor(() => expect(getMatePostMock()[0]).toMatchObject({ title: '라면 박스 나눠요', priceType: 'SPLIT', amount: 24000, place: null }));
  }, 15_000);

  it('불러오지 못하면 다시 시도할 수 있다', async () => {
    server.use(http.get('*/api/recruitments', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    renderWithQuery([{ path: paths.mate, element: <MateBoard /> }], '/mate');
    expect(await screen.findByText('모집 글을 불러오지 못했어요')).toBeInTheDocument();
    server.resetHandlers();
    await setupUser().click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText('모집 글 5개')).toBeInTheDocument();
  });

  // 시각이 모두 같은 25건. 같은 시각 안에서는 커서 ID로만 다음 쪽이 갈린다.
  function manyPosts(bookmarked: boolean) {
    const base = createServerRecruitmentFixtures()[0]!;
    return Array.from({ length: 25 }, (_, index) => ({
      ...base,
      recruitmentId: mockRecruitmentId(index + 1),
      title: `글 ${index + 1}`,
      bookmarked,
      bookmarkedAt: bookmarked ? base.createdAt : null,
      bookmarkId: bookmarked ? index + 1 : null,
    }));
  }

  it.each([
    ['최신순', 'cursorCreatedAt'],
    ['마감 임박순', 'cursorDeadlineAt'],
  ])('%s 다음 쪽은 모집 글 UUID를 커서로 보내 겹치거나 빠지지 않는다', async (tab, cursorAt) => {
    resetMatePostMock(manyPosts(false));
    const requests: URL[] = [];
    const record = ({ request }: { request: Request }) => { requests.push(new URL(request.url)); };
    server.events.on('request:start', record);
    try {
      const user = setupUser();
      await renderBoard();
      await user.click(screen.getByRole('tab', { name: tab }));
      expect(await screen.findByText('모집 글 20개')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: '모집 글 더 보기' }));
      expect(await screen.findByText('모집 글 25개')).toBeInTheDocument();
      expect(new Set(screen.getAllByText(/^글 \d+$/).map((item) => item.textContent)).size).toBe(25);
      const next = requests.at(-1)!.searchParams;
      expect(next.get('cursorId')).toBe(mockRecruitmentId(6));
      expect(next.get(cursorAt)).toBeTruthy();
    } finally {
      server.events.removeListener('request:start', record);
    }
  });

  it('즐겨찾기 다음 쪽은 즐겨찾기 기록 번호(숫자)를 커서로 보낸다', async () => {
    resetMatePostMock(manyPosts(true));
    const user = setupUser();
    await renderBoard();
    await user.click(screen.getByRole('button', { name: '즐겨찾기만 보기' }));
    expect(await screen.findByText('저장한 글 20개')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '모집 글 더 보기' }));
    expect(await screen.findByText('저장한 글 25개')).toBeInTheDocument();
  });
});
