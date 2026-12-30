import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { adminSchedulesAsUserList, getMswAdminSchedules } from '@test/msw/handlers/adminSchedules';
import { fail } from '@test/msw/handlers/envelope';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';

beforeAll(async () => {
  await import('./AdminDormitorySchedulesPage');
});

beforeEach(() => {
  setSessionScenario({ session: 'admin' });
  // 사용자용 목록이 관리자가 바꾼 일정을 주게 한다.
  server.use(adminSchedulesAsUserList);
});

afterEach(() => {
  server.events.removeAllListeners('request:start');
});

const OCTOBER = `${paths.admin.dormitorySchedules}?month=2026-10`;
const main = () => within(screen.getByRole('main'));

// 화면을 열고 머리글이 나올 때까지 기다린다(그 전에는 불러오는 중 화면이 main이다).
async function openPage(route = OCTOBER) {
  const rendered = renderWithProviders({ route });
  await screen.findByRole('heading', { name: '생활관 일정' });
  return rendered;
}
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

// 일정 등록·수정 요청의 줄과 본문을 모은다.
function recordWrites() {
  const sent: Array<{ line: string; body?: unknown }> = [];
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'GET') return;
    // 줄은 요청이 나가는 즉시 남기고(안 나간 것을 바로 확인), 본문은 읽히면 채운다.
    const entry: { line: string; body?: unknown } = { line: `${request.method} ${new URL(request.url).pathname}` };
    sent.push(entry);
    if (request.method !== 'DELETE') void request.clone().json().then((body: unknown) => (entry.body = body));
  });
  return sent;
}

describe('AD-08 생활관 일정 탭', () => {
  it('한 달 일정을 날짜별로 보여 주고, 달을 넘긴다', async () => {
    const user = userEvent.setup();
    const { router } = await openPage();
    expect(await main().findByRole('heading', { name: '2026년 10월' })).toBeInTheDocument();
    const day = await main().findByRole('region', { name: '10월 20일 (화)' });
    expect(within(day).getByRole('button', { name: /^열람실 24시간 개방\s*기타 · 10\.20 ~ 10\.24$/ })).toBeInTheDocument();
    const firstDay = main().getByRole('region', { name: '10월 1일 (목)' });
    expect(within(firstDay).getByRole('button', { name: /세탁기 점검\s*기타 · 10:00–14:00$/ })).toBeInTheDocument();

    await user.click(main().getByRole('button', { name: '다음 달' }));
    await waitFor(() => expect(router.state.location.search).toBe('?month=2026-11'));
    expect(await main().findByRole('button', { name: /^동계 잔류 신청 시작\s*신청 · 11\.20 ~ 12\.4$/ })).toBeInTheDocument();
  });

  it('새 일정은 입력을 검사한 뒤 한국 시간으로 보낸다(종일 마지막 날은 다음 날 0시)', async () => {
    const user = userEvent.setup();
    const { router } = await openPage();
    await main().findByRole('region', { name: '10월 20일 (화)' });
    const sent = recordWrites();

    await user.click(main().getByRole('button', { name: '일정 추가' }));
    await waitFor(() => expect(router.state.location.search).toBe('?month=2026-10&sheet=new'));
    const sheet = within(await screen.findByRole('dialog', { name: '일정 추가' }));
    await user.click(sheet.getByRole('button', { name: '저장하기' }));
    expect(sheet.getByText('제목을 입력해 주세요')).toBeInTheDocument();
    expect(sheet.getByText('종류를 골라 주세요')).toBeInTheDocument();
    expect(sent).toEqual([]);

    await user.type(sheet.getByLabelText('제목'), '중간고사 소등 연장');
    await user.click(sheet.getByRole('button', { name: '기타' }));
    change('시작일', '2026-10-21');
    change('마지막 날 (선택)', '2026-10-23');
    await user.click(sheet.getByRole('button', { name: '저장하기' }));

    expect(await screen.findByText('일정을 추가했어요')).toBeInTheDocument();
    expect(sent).toEqual([
      {
        line: 'POST /api/admin/dormitory-schedules',
        body: {
          title: '중간고사 소등 연장',
          category: 'OTHER',
          allDay: true,
          startAt: '2026-10-21T00:00:00+09:00',
          endAt: '2026-10-24T00:00:00+09:00',
        },
      },
    ]);
    expect(await main().findByRole('button', { name: /^중간고사 소등 연장\s*기타 · 10\.21 ~ 10\.23$/ })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?month=2026-10');
  });

  it('고치면 바뀐 항목만 보내고, 그대로면 저장을 막는다', async () => {
    const user = userEvent.setup();
    await openPage();
    await user.click(await main().findByRole('button', { name: /^정기 호실 점검\s*기타 · 10:00–17:00/ }));
    const sheet = within(await screen.findByRole('dialog', { name: '일정 고치기' }));
    expect(sheet.getByLabelText('시작 시각')).toHaveValue('2026-10-13T10:00');
    expect(sheet.getByRole('button', { name: '저장하기' })).toBeDisabled();
    const sent = recordWrites();

    change('종료 시각 (선택)', '2026-10-13T18:00');
    await user.click(sheet.getByRole('button', { name: '저장하기' }));
    expect(await screen.findByText('일정을 고쳤어요')).toBeInTheDocument();
    expect(sent).toEqual([{ line: 'PATCH /api/admin/dormitory-schedules/6', body: { endAt: '2026-10-13T18:00:00+09:00' } }]);
  });

  it('지우기 전에 확인하고, 지우면 시트도 닫힌다', async () => {
    const user = userEvent.setup();
    const { router } = await openPage();
    await user.click(await main().findByRole('button', { name: /^가을 야식 파티/ }));
    await user.click(within(await screen.findByRole('dialog', { name: '일정 고치기' })).getByRole('button', { name: '이 일정 지우기' }));
    const dialog = within(await screen.findByRole('alertdialog', { name: '이 일정을 지울까요?' }));
    await user.click(dialog.getByRole('button', { name: '지우기' }));

    expect(await screen.findByText('일정을 지웠어요')).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.search).toBe('?month=2026-10'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(main().queryByRole('button', { name: /^가을 야식 파티/ })).not.toBeInTheDocument();
    expect(getMswAdminSchedules().some((item) => item.id === 9)).toBe(false);
  });

  it('서버가 거절하면 시트에 안내한다', async () => {
    server.use(http.patch('*/api/admin/dormitory-schedules/:id', () => fail(400, 'INVALID_INPUT', '형식 오류')));
    const user = userEvent.setup();
    await openPage();
    await user.click(await main().findByRole('button', { name: /^소방 대피 훈련/ }));
    const sheet = within(await screen.findByRole('dialog', { name: '일정 고치기' }));
    await user.type(sheet.getByLabelText('제목'), ' 2차');
    await user.click(sheet.getByRole('button', { name: '저장하기' }));
    expect(await sheet.findByRole('alert')).toHaveTextContent('입력한 내용을 다시 확인해 주세요');
  });

  it('목록을 못 불러오면 다시 시도할 수 있다', async () => {
    server.use(http.get('*/api/dormitory-schedules', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    await openPage();
    expect(await main().findByText('일정을 불러오지 못했어요')).toBeInTheDocument();
    expect(main().getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });
});
