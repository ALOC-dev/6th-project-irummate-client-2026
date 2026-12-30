import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { MSW_ADMIN_FAQ_SEED_COUNT } from '@test/msw/fixtures/adminOperations';
import { setMswAdminFaqs } from '@test/msw/handlers/adminOperations';
import { fail } from '@test/msw/handlers/envelope';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';

beforeAll(() => import('./AdminFaqsPage'));

// FAQ API로 보낸 POST·PATCH 본문
const bodies: unknown[] = [];

beforeEach(() => {
  setSessionScenario({ session: 'admin' });
  bodies.length = 0;
  server.events.on('request:start', async ({ request }) => {
    if (!new URL(request.url).pathname.startsWith('/api/admin/chatbot/faqs') || request.method === 'GET') return;
    const text = await request.clone().text();
    bodies.push(text ? JSON.parse(text) : null);
  });
});

afterEach(() => void server.events.removeAllListeners('request:start'));

type User = ReturnType<typeof userEvent.setup>;
type Draft = { category: string; question: string; answer: string };

const openPage = async () => {
  const view = renderWithProviders({ route: paths.admin.faqs });
  await screen.findByRole('region', { name: '기숙사비' });
  return view;
};

const openAddSheet = async (user: User) => {
  await user.click(screen.getByRole('button', { name: 'FAQ 추가' }));
  return screen.findByRole('dialog', { name: 'FAQ 추가' });
};

const fillDraft = async (user: User, sheet: HTMLElement, index: number, { category, question, answer }: Draft) => {
  const draft = within(sheet).getByRole('group', { name: `FAQ ${index}` });
  await user.click(within(within(draft).getByRole('group', { name: `FAQ ${index} 분류` })).getByRole('button', { name: category }));
  await user.type(within(draft).getByLabelText('질문'), question);
  await user.type(within(draft).getByLabelText('답변'), answer);
  return draft;
};

describe('AD-09 이룸봇 FAQ', () => {
  it('분류별로 묶어 보여 주고, 개수와 켜진 수를 알린다', async () => {
    await openPage();
    expect(screen.getByText('3개 · 켜짐 2개')).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      '기숙사비',
      '시설 이용',
      '생활 규칙',
    ]);
    const rule = screen.getByRole('region', { name: '생활 규칙' });
    expect(within(rule).getByText('꺼짐 · rule.curfew')).toBeInTheDocument();
    expect(within(rule).getByRole('switch', { name: '통금 시간이 있나요? 켜기' })).toHaveAttribute('aria-checked', 'false');
  });

  it('스위치를 누르면 켜기를 보내고, 다시 읽은 값으로 바뀐다', async () => {
    const user = userEvent.setup();
    await openPage();
    await user.click(screen.getByRole('switch', { name: '통금 시간이 있나요? 켜기' }));
    await waitFor(() =>
      expect(screen.getByRole('switch', { name: '통금 시간이 있나요? 켜기' })).toHaveAttribute('aria-checked', 'true'),
    );
    expect(bodies).toEqual([{ active: true }]);
    expect(screen.getByText('3개 · 켜짐 3개')).toBeInTheDocument();
  });

  it('켜기·끄기에 실패하면 알리고 스위치는 서버 값으로 남는다', async () => {
    const user = userEvent.setup();
    server.use(http.patch('*/api/admin/chatbot/faqs/:id/active', () => fail(404, 'NOT_FOUND_FAQ', '없음')));
    await openPage();
    await user.click(screen.getByRole('switch', { name: '세탁실은 몇 시까지 쓸 수 있나요? 켜기' }));
    expect(await screen.findByText('FAQ를 찾을 수 없어요')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: '세탁실은 몇 시까지 쓸 수 있나요? 켜기' })).toHaveAttribute('aria-checked', 'true');
  });

  it('빈 칸으로 추가하면 보내지 않고 칸마다 알린다', async () => {
    const user = userEvent.setup();
    await openPage();
    const sheet = await openAddSheet(user);
    await user.click(within(sheet).getByRole('button', { name: '추가하기' }));
    expect(within(sheet).getByText('분류를 골라 주세요')).toBeInTheDocument();
    expect(within(sheet).getByText('질문을 적어 주세요')).toBeInTheDocument();
    expect(within(sheet).getByText('답변을 적어 주세요')).toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it('여러 개를 한 번에 추가하면 목록에 나타나고 결과를 알린다', async () => {
    const user = userEvent.setup();
    const { router } = await openPage();
    const sheet = await openAddSheet(user);
    await fillDraft(user, sheet, 1, { category: '룸메이트', question: '  룸메이트를 바꿀 수 있나요? ', answer: '행정실에 문의해 주세요.' });
    await user.click(within(sheet).getByRole('button', { name: 'FAQ 하나 더' }));
    // 새 칸은 앞 칸의 분류를 이어받는다.
    const second = within(sheet).getByRole('group', { name: 'FAQ 2' });
    expect(within(second).getByRole('button', { name: '룸메이트' })).toHaveAttribute('aria-pressed', 'true');
    await user.type(within(second).getByLabelText('질문'), '방을 바꿀 수 있나요?');
    await user.type(within(second).getByLabelText('답변'), '학기마다 한 번 신청할 수 있어요.');
    await user.click(within(sheet).getByRole('button', { name: '2개 추가하기' }));

    expect(await screen.findByText('FAQ 2개를 추가했어요')).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.search).toBe(''));
    const sent = bodies[0] as { faqs: (Draft & { sourceKey: string })[] };
    expect(sent.faqs.map(({ category, question }) => [category, question])).toEqual([
      ['ROOMMATE', '룸메이트를 바꿀 수 있나요?'],
      ['ROOMMATE', '방을 바꿀 수 있나요?'],
    ]);
    expect(sent.faqs.map((item) => item.sourceKey)).toEqual([
      expect.stringMatching(/^admin\.\d{14}\.1$/),
      expect.stringMatching(/^admin\.\d{14}\.2$/),
    ]);
    const roommate = await screen.findByRole('region', { name: '룸메이트' });
    expect(within(roommate).getByText('방을 바꿀 수 있나요?')).toBeInTheDocument();
  });

  it('칸을 빼면 남은 칸만 보낸다', async () => {
    const user = userEvent.setup();
    await openPage();
    const sheet = await openAddSheet(user);
    await user.click(within(sheet).getByRole('button', { name: 'FAQ 하나 더' }));
    await fillDraft(user, sheet, 2, { category: '시설 이용', question: '헬스장이 있나요?', answer: '지하 1층에 있어요.' });
    await user.click(within(sheet).getByRole('button', { name: 'FAQ 1 빼기' }));
    await user.click(within(sheet).getByRole('button', { name: '추가하기' }));
    expect(await screen.findByText('FAQ 1개를 추가했어요')).toBeInTheDocument();
    expect((bodies[0] as { faqs: { question: string }[] }).faqs.map((item) => item.question)).toEqual(['헬스장이 있나요?']);
  });

  it('이미 있는 키에 다른 내용을 넣으면 시트에 알리고 닫지 않는다', async () => {
    const user = userEvent.setup();
    await openPage();
    const sheet = await openAddSheet(user);
    const draft = await fillDraft(user, sheet, 1, { category: '기숙사비', question: '환불되나요?', answer: '일부 환불돼요.' });
    const key = within(draft).getByLabelText('키');
    await user.clear(key);
    await user.type(key, 'payment.fee-deadline');
    await user.click(within(sheet).getByRole('button', { name: '추가하기' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('이미 있는 키에 다른 내용을 넣었어요. 키를 바꿔 주세요');
    expect(screen.getByRole('dialog', { name: 'FAQ 추가' })).toBeInTheDocument();
  });

  it('FAQ가 없으면 기본 FAQ를 넣을 수 있다', async () => {
    const user = userEvent.setup();
    setMswAdminFaqs([]);
    renderWithProviders({ route: paths.admin.faqs });
    expect(await screen.findByText('아직 FAQ가 없어요')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '기본 FAQ 넣기' }));
    const dialog = await screen.findByRole('alertdialog', { name: '기본 FAQ를 넣을까요?' });
    await user.click(within(dialog).getByRole('button', { name: '넣기' }));
    expect(await screen.findByText(`기본 FAQ ${MSW_ADMIN_FAQ_SEED_COUNT}개를 넣었어요`)).toBeInTheDocument();
    expect(await screen.findByText(`${MSW_ADMIN_FAQ_SEED_COUNT}개 · 켜짐 ${MSW_ADMIN_FAQ_SEED_COUNT}개`)).toBeInTheDocument();
  });

  it('목록을 못 불러오면 다시 시도할 수 있다', async () => {
    const user = userEvent.setup();
    server.use(http.get('*/api/admin/chatbot/faqs', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류'), { once: true }));
    renderWithProviders({ route: paths.admin.faqs });
    expect(await screen.findByText('FAQ를 불러오지 못했어요')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByRole('region', { name: '기숙사비' })).toBeInTheDocument();
  });
});
