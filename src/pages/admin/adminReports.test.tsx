import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { mockRecruitmentId } from '@test/msw/fixtures/recruitmentId';
import { getMswHiddenRecruitmentIds } from '@test/msw/handlers/adminOperations';
import { fail } from '@test/msw/handlers/envelope';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';

beforeAll(async () => {
  await Promise.all([import('./AdminReportsPage'), import('./AdminReportDetailPage'), import('./AdminHomePage')]);
});

beforeEach(() => {
  setSessionScenario({ session: 'admin' });
});

afterEach(() => {
  server.events.removeAllListeners('request:start');
});

// 가장 최근 처리 대기 신고(모집글 신고, 대상 닉네임15)와, 탈퇴한 사용자를 신고한 검토 완료 건(프로필 신고)
const RECRUITMENT_REPORT = 'msw-report-21';
const WITHDRAWN_REPORT = 'msw-report-07';

const rows = () => within(screen.getByRole('region', { name: '목록' })).getAllByRole('button', { name: /^닉네임/ });
// 상세 칸 안의 요소. 목록의 상태 탭과 이름이 겹치지 않게 상세 칸 안에서만 찾는다.
const detail = async () => within(await screen.findByRole('region', { name: '상세' }));

// 신고 처리 요청의 경로와 본문을 모은다.
function recordPatches() {
  const patches: Array<{ path: string; body: unknown }> = [];
  server.events.on('request:start', ({ request }) => {
    if (request.method !== 'PATCH') return;
    const path = new URL(request.url).pathname;
    void request.clone().text().then((text) => patches.push({ path, body: text ? (JSON.parse(text) as unknown) : null }));
  });
  return patches;
}

describe('AD-06 신고 목록', () => {
  it('처리 대기 탭이 기본이고, 탭을 바꾸면 그 상태의 신고만 보인다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.admin.reports });
    expect(await screen.findByText('9건')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '처리 대기' })).toHaveAttribute('aria-pressed', 'true');
    expect(rows()[0]).toHaveAccessibleName(/^닉네임15.*매이트 모집글 · 2026\.12\.21 · 신고자 닉네임21/);

    await user.click(screen.getByRole('button', { name: '기각' }));
    await waitFor(() => expect(router.state.location.search).toBe('?status=DISMISSED'));
    expect(await screen.findByText('5건')).toBeInTheDocument();
  });

  it('탈퇴한 대상은 탈퇴로 표시한다', async () => {
    renderWithProviders({ route: `${paths.admin.reports}?status=REVIEWED` });
    expect(await screen.findByRole('button', { name: /^닉네임 없음 \(탈퇴\)/ })).toBeInTheDocument();
  });

  it('줄을 누르면 탭을 유지한 채 상세가 열린다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.admin.reports });
    await screen.findByText('9건');
    await user.click(rows()[0]!);
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.admin.report(RECRUITMENT_REPORT)));
    expect(await (await detail()).findByText('신고 사유 21: 불쾌한 표현이 있어요.')).toBeInTheDocument();
  });

  it('불러오지 못하면 다시 시도할 수 있다', async () => {
    server.use(http.get('*/api/admin/reports', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    renderWithProviders({ route: paths.admin.reports });
    expect(await screen.findByText('신고를 불러오지 못했어요')).toBeInTheDocument();
  });
});

describe('AD-06 신고 상세', () => {
  it('처리 결과를 고르지 않으면 보내지 않고, 고르면 메모와 함께 저장한다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.admin.report(RECRUITMENT_REPORT) });
    await user.click(await (await detail()).findByRole('button', { name: '처리하기' }));
    const sheet = await screen.findByRole('dialog', { name: '신고를 처리할까요?' });
    const patches = recordPatches();

    await user.click(within(sheet).getByRole('button', { name: '저장하기' }));
    expect(within(sheet).getByText('처리 결과를 골라 주세요')).toBeInTheDocument();
    expect(patches).toEqual([]);

    await user.click(within(sheet).getByRole('radio', { name: /^조치 완료/ }));
    await user.type(within(sheet).getByLabelText('관리자 메모 (선택)'), '  경고함 ');
    await user.click(within(sheet).getByRole('button', { name: '저장하기' }));
    expect(await screen.findByText('신고 처리 결과를 저장했어요')).toBeInTheDocument();
    expect(patches).toEqual([
      { path: `/api/admin/reports/${RECRUITMENT_REPORT}`, body: { status: 'ACTION_TAKEN', adminNote: '경고함' } },
    ]);
    const panel = await detail();
    expect(await panel.findByText('경고함')).toBeInTheDocument();
    expect(panel.getByText('조치 완료')).toBeInTheDocument();
    expect(panel.getByRole('button', { name: '처리 결과 바꾸기' })).toBeInTheDocument();
  });

  it('이미 처리한 신고는 지금 결과와 메모를 채워 연다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.admin.report(WITHDRAWN_REPORT) });
    const panel = await detail();
    expect(await panel.findByText('닉네임 없음 (탈퇴)')).toBeInTheDocument();
    await user.click(panel.getByRole('button', { name: '처리 결과 바꾸기' }));
    const sheet = await screen.findByRole('dialog', { name: '신고를 처리할까요?' });
    expect(within(sheet).getByRole('radio', { name: /^검토 완료/ })).toHaveAttribute('aria-checked', 'true');
    expect(within(sheet).getByLabelText('관리자 메모 (선택)')).toHaveValue('확인함');
  });

  it('모집글 신고는 확인 뒤 그 글을 숨긴다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.admin.report(RECRUITMENT_REPORT) });
    await user.click(await (await detail()).findByRole('button', { name: '모집글 숨기기' }));
    const dialog = await screen.findByRole('alertdialog', { name: '모집글을 숨길까요?' });
    await user.click(within(dialog).getByRole('button', { name: '숨기기' }));
    expect(await screen.findByText('모집글을 숨겼어요')).toBeInTheDocument();
    expect([...getMswHiddenRecruitmentIds()]).toEqual([mockRecruitmentId(21)]);
  });

  it('숨길 모집글이 없으면 확인 창에 알린다', async () => {
    const user = userEvent.setup();
    server.use(
      http.patch('*/api/admin/recruitments/:id/hide', () => fail(404, 'RECRUITMENT_NOT_FOUND', '모집글을 찾을 수 없습니다.')),
    );
    renderWithProviders({ route: paths.admin.report(RECRUITMENT_REPORT) });
    await user.click(await (await detail()).findByRole('button', { name: '모집글 숨기기' }));
    const dialog = await screen.findByRole('alertdialog', { name: '모집글을 숨길까요?' });
    await user.click(within(dialog).getByRole('button', { name: '숨기기' }));
    expect(await within(dialog).findByText('모집글을 찾을 수 없어요. 이미 지워진 글일 수 있어요')).toBeInTheDocument();
  });

  it('모집글이 아닌 신고에는 숨기기 단추가 없고, 신고 대상 사용자로 갈 수 있다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.admin.report(WITHDRAWN_REPORT) });
    const panel = await detail();
    await panel.findByText('신고 사유 7: 불쾌한 표현이 있어요.');
    expect(panel.queryByRole('button', { name: '모집글 숨기기' })).not.toBeInTheDocument();
    await user.click(panel.getByRole('button', { name: '신고 대상 사용자 보기' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.admin.user('msw-member-04')));
  });
});

describe('AD-01 관리자 홈', () => {
  it('신고 처리 대기 건수를 보여 주고, 누르면 신고 목록으로 간다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.admin.home });
    const todo = await screen.findByRole('region', { name: '처리할 일' });
    await user.click(await within(todo).findByRole('button', { name: /^신고 처리 대기\s*9건$/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.admin.reports));
  });
});
