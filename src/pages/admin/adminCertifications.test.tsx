import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { MSW_ADMIN_CERTIFICATION_IDS as IDS } from '@test/msw/fixtures/admin';
import { fail } from '@test/msw/handlers/envelope';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';

beforeAll(async () => {
  await Promise.all([import('./AdminCertificationsPage'), import('./AdminCertificationDetailPage')]);
});

beforeEach(() => {
  setSessionScenario({ session: 'admin' });
});

afterEach(() => {
  server.events.removeAllListeners('request:start');
});

// 상세 화면의 승인·반려 단추. 목록의 상태 탭(승인·반려)과 이름이 같아 상세 칸 안에서만 찾는다.
const detail = () => within(screen.getByRole('region', { name: '상세' }));
const findAction = async (name: '승인' | '반려') =>
  within(await screen.findByRole('region', { name: '상세' })).findByRole('button', { name });
const rows = () => within(screen.getByRole('region', { name: '목록' })).getAllByRole('button', { name: /^테스트/ });

// 승인·반려 요청의 경로와 본문을 모은다.
function recordReviews() {
  const reviews: Array<{ path: string; body: unknown }> = [];
  server.events.on('request:start', ({ request }) => {
    if (request.method !== 'PATCH') return;
    void request
      .clone()
      .json()
      .then((body: unknown) => reviews.push({ path: new URL(request.url).pathname, body }));
  });
  return reviews;
}

describe('AD-04 기숙사 인증 목록', () => {
  it('심사 대기 탭이 기본이고, 탭을 바꾸면 그 상태의 요청만 보인다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.admin.certifications });
    expect(await screen.findByText('3건')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '심사 대기' })).toHaveAttribute('aria-pressed', 'true');
    expect(rows()).toHaveLength(3);
    expect(rows()[0]).toHaveAccessibleName(/^테스트10/);
    expect(rows()[2]).toHaveAccessibleName(/^테스트12 \(닉네임12\).*2026-1 학기/);

    await user.click(screen.getByRole('button', { name: '반려' }));
    await waitFor(() => expect(router.state.location.search).toBe('?status=REJECTED'));
    expect(await screen.findByText('1건')).toBeInTheDocument();
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toHaveAccessibleName(/^테스트07/);

    await user.click(screen.getByRole('button', { name: '만료' }));
    await waitFor(() => expect(router.state.location.search).toBe('?status=EXPIRED'));
    await waitFor(() => expect(rows()[0]).toHaveAccessibleName(/^테스트08/));
    expect(rows()).toHaveLength(1);
  });

  it('줄을 누르면 탭을 유지한 채 상세가 열린다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: `${paths.admin.certifications}?status=APPROVED` });
    await user.click(await screen.findByRole('button', { name: /^테스트06/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.admin.certification(IDS.approved)));
    expect(router.state.location.search).toBe('?status=APPROVED');
    expect(await screen.findByRole('heading', { name: '테스트06' })).toBeInTheDocument();
  });

  it('불러오지 못하면 다시 시도할 수 있다', async () => {
    server.use(http.get('*/api/admin/certifications', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    renderWithProviders({ route: paths.admin.certifications });
    expect(await screen.findByText('인증 요청을 불러오지 못했어요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });
});

describe('AD-04 인증 상세', () => {
  it('확인 뒤 승인하면 받은 version을 보내고, 사진이 지워졌다고 안내한다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.admin.certification(IDS.pendingResubmitted) });
    expect(await screen.findByRole('img', { name: '기숙사 인증 사진' })).toBeInTheDocument();
    const reviews = recordReviews();

    await user.click(detail().getByRole('button', { name: '승인' }));
    await waitFor(() => expect(router.state.location.search).toBe('?confirm=approve'));
    const dialog = await screen.findByRole('alertdialog', { name: '테스트11 인증을 승인할까요?' });
    await user.click(within(dialog).getByRole('button', { name: '승인하기' }));

    expect(await screen.findByText('인증을 승인했어요')).toBeInTheDocument();
    expect(reviews).toEqual([
      { path: `/api/admin/certifications/${IDS.pendingResubmitted}/approve`, body: { expectedVersion: 3 } },
    ]);
    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(await screen.findByText('심사가 끝나 인증 사진이 지워졌어요')).toBeInTheDocument();
    expect(detail().queryByRole('button', { name: '승인' })).not.toBeInTheDocument();
  });

  it('반려 사유가 비면 보내지 않고, 사유를 적어 반려하면 상세에 사유가 보인다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.admin.certification(IDS.pending) });
    await user.click(await findAction('반려'));
    const sheet = await screen.findByRole('dialog', { name: '테스트10 인증을 반려할까요?' });
    const reviews = recordReviews();

    await user.click(within(sheet).getByRole('button', { name: '반려하기' }));
    expect(within(sheet).getByRole('alert')).toHaveTextContent('반려 사유를 적어 주세요');
    expect(reviews).toEqual([]);

    await user.type(within(sheet).getByLabelText('반려 사유'), '  호실 번호가 안 보여요 ');
    await user.click(within(sheet).getByRole('button', { name: '반려하기' }));
    expect(await screen.findByText('인증을 반려했어요')).toBeInTheDocument();
    expect(reviews).toEqual([
      {
        path: `/api/admin/certifications/${IDS.pending}/reject`,
        body: { expectedVersion: 0, adminComment: '호실 번호가 안 보여요' },
      },
    ]);
    expect(await screen.findByText('호실 번호가 안 보여요')).toBeInTheDocument();
  });

  it('지난 학기 요청은 승인할 수 없다고 확인 창에 알린다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.admin.certification(IDS.pendingLastSemester) });
    await user.click(await findAction('승인'));
    const dialog = await screen.findByRole('alertdialog', { name: '테스트12 인증을 승인할까요?' });
    await user.click(within(dialog).getByRole('button', { name: '승인하기' }));
    expect(await within(dialog).findByText('지난 학기 요청은 승인할 수 없어요. 반려해 주세요')).toBeInTheDocument();
  });

  it('다른 관리자가 먼저 처리했으면 확인 창을 닫고 알린다', async () => {
    const user = userEvent.setup();
    server.use(
      http.patch('*/api/admin/certifications/:id/approve', () =>
        fail(409, 'UPDATE_CONFLICT', '요청한 데이터가 변경되었습니다.'),
      ),
    );
    const { router } = renderWithProviders({ route: paths.admin.certification(IDS.pending) });
    await user.click(await findAction('승인'));
    const dialog = await screen.findByRole('alertdialog', { name: '테스트10 인증을 승인할까요?' });
    await user.click(within(dialog).getByRole('button', { name: '승인하기' }));
    expect(await screen.findByText('다른 관리자가 먼저 처리한 요청이에요. 최신 상태를 불러왔어요')).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.search).toBe(''));
  });

  it('사진을 못 불러오면 상세를 다시 받아 새 주소로 그린다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.admin.certification(IDS.pending) });
    const image = await screen.findByRole('img', { name: '기숙사 인증 사진' });
    const firstUrl = image.getAttribute('src');
    fireEvent.error(image);

    await user.click(await screen.findByRole('button', { name: '사진 다시 불러오기' }));
    const reloaded = await screen.findByRole('img', { name: '기숙사 인증 사진' });
    expect(reloaded.getAttribute('src')).not.toBe(firstUrl);
  });

  it('심사가 끝난 요청은 반려 사유만 보이고 단추가 없다', async () => {
    renderWithProviders({ route: paths.admin.certification(IDS.rejected) });
    expect(await screen.findByText('사진에서 호실 번호가 보이지 않습니다.')).toBeInTheDocument();
    expect(screen.getByText('심사가 끝나 인증 사진이 지워졌어요')).toBeInTheDocument();
    expect(detail().queryByRole('button', { name: '승인' })).not.toBeInTheDocument();
  });
});
