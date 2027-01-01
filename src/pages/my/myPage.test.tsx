import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { env } from '@shared/config/env';
import { externalBrowser } from '@shared/platform';
import { fail } from '@test/msw/handlers/envelope';
import { mswUserDetail } from '@test/msw/handlers/profile';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';
import { screenHeading } from '@test/screenHeading';

const slow = { timeout: 5000 };
// env는 앱 시작 때 한 번 읽은 값이다. 문의 주소만 테스트마다 바꿔 본다.
const mutableEnv = env as { inquiryOpenChatUrl: string };
const originalInquiryUrl = env.inquiryOpenChatUrl;

function openMy(route: string = paths.my) {
  setSessionScenario({ session: 'certified' });
  const user = userEvent.setup();
  return { ...renderWithProviders({ route }), user };
}

async function expectMy() {
  return screen.findByRole('heading', { name: screenHeading('MY-01') }, slow);
}

afterEach(() => {
  mutableEnv.inquiryOpenChatUrl = originalInquiryUrl;
  vi.restoreAllMocks();
});

describe('MY', () => {
  it('학생증 카드에 저장된 실명을 보여 준다', async () => {
    openMy();
    await expectMy();
    const card = await screen.findByRole('region', { name: '학생증 프로필' });
    expect(await within(card).findByText(mswUserDetail.realName)).toBeInTheDocument();
  });

  it.each([
    ['생활 패턴 설문 수정', paths.survey],
    ['알림 설정', paths.notificationSettings],
    ['서비스 이용약관', paths.policy('tos')],
    ['개인정보 처리방침', paths.policy('privacy')],
    ['운영정책', paths.policy('operation')],
  ])('%s → %s', async (title, path) => {
    const { user, router } = openMy();
    await expectMy();
    // 보조 문구가 있는 줄은 이름 뒤에 보조 문구가 붙는다.
    await user.click(screen.getByRole('button', { name: new RegExp(`^${title}`) }));
    // 화면이 지연 로딩이라 처음 여는 화면은 기본 대기 1초를 넘길 수 있다.
    await waitFor(() => expect(router.state.location.pathname).toBe(path), slow);
  });

  it('설문 화면이 남긴 안내를 한 번 띄운다', async () => {
    window.sessionStorage.setItem('irummate.oneTimeToast', '설문을 수정했어요');
    openMy();
    await expectMy();
    expect(await screen.findByText('설문을 수정했어요')).toBeInTheDocument();
    expect(window.sessionStorage.getItem('irummate.oneTimeToast')).toBeNull();
  });

  it('문의 및 신고는 오픈채팅 주소를 외부 브라우저로 연다', async () => {
    mutableEnv.inquiryOpenChatUrl = 'https://open.kakao.com/o/test';
    const open = vi.spyOn(externalBrowser, 'open').mockResolvedValue();
    const { user } = openMy();
    await expectMy();
    await user.click(screen.getByRole('button', { name: /문의 및 신고/ }));
    expect(open).toHaveBeenCalledWith('https://open.kakao.com/o/test');
  });

  it('문의 주소가 비어 있으면 안내만 띄운다', async () => {
    mutableEnv.inquiryOpenChatUrl = '';
    const open = vi.spyOn(externalBrowser, 'open');
    const { user } = openMy();
    await expectMy();
    await user.click(screen.getByRole('button', { name: /문의 및 신고/ }));
    expect(await screen.findByRole('status')).toHaveTextContent('문의 창구를 준비하고 있어요');
    expect(open).not.toHaveBeenCalled();
  });

  it('개인정보 동의 관리은 ?settings=privacy 시트로 열고 닫기로 닫는다', async () => {
    const { user, router } = openMy();
    await expectMy();
    await user.click(screen.getByRole('button', { name: '개인정보 동의 관리' }));
    expect(router.state.location.search).toBe('?settings=privacy');
    const sheet = await screen.findByRole('dialog', { name: '개인정보 동의 관리' });
    await user.click(within(sheet).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(router.state.location.search).toBe(''));
  });

  it('로그아웃하면 로그인 화면으로 간다', async () => {
    const { user, router } = openMy();
    await expectMy();
    await user.click(screen.getByRole('button', { name: '로그아웃' }));
    await screen.findByRole('heading', { name: screenHeading('ON-01') }, slow);
    expect(router.state.location.pathname).toBe(paths.login);
  });
});

describe('MY 회원탈퇴', () => {
  async function openWithdraw() {
    const view = openMy();
    await expectMy();
    await view.user.click(screen.getByRole('button', { name: '회원탈퇴' }));
    const sheet = await screen.findByRole('dialog', { name: '회원탈퇴를 신청할까요?' });
    return { ...view, sheet };
  }

  it('확인 시트는 ?confirm=withdraw로 열고 삭제·잔존 범위를 보여 준다', async () => {
    const { router, sheet } = await openWithdraw();
    expect(router.state.location.search).toBe('?confirm=withdraw');
    expect(within(sheet).getByText(/일부 정보는 탈퇴 후에도 남을 수 있어요/)).toBeInTheDocument();
  });

  it('취소하면 시트만 닫히고 MY에 남는다', async () => {
    const { user, router, sheet } = await openWithdraw();
    await user.click(within(sheet).getByRole('button', { name: '취소' }));
    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(router.state.location.pathname).toBe(paths.my);
  });

  it('삭제 범위를 열면 처리방침을 보여 주고, 닫으면 확인 시트로 돌아온다', async () => {
    const { user, router, sheet } = await openWithdraw();
    await user.click(within(sheet).getByRole('button', { name: '삭제 범위와 보유 기간 보기' }));
    const policy = await screen.findByRole('dialog', { name: '개인정보 처리방침' });
    expect(within(policy).getByRole('heading', { name: /^제5항/ })).toHaveAttribute('id', 'delete-account');
    await user.click(within(policy).getByRole('button', { name: '닫기' }));
    expect(await screen.findByRole('dialog', { name: '회원탈퇴를 신청할까요?' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?confirm=withdraw');
  });

  it('탈퇴하기를 누르면 로그인 화면으로 간다', async () => {
    const { user, router, sheet } = await openWithdraw();
    await user.click(within(sheet).getByRole('button', { name: '회원탈퇴' }));
    await screen.findByRole('heading', { name: screenHeading('ON-01') }, slow);
    expect(router.state.location.pathname).toBe(paths.login);
  });

  it('탈퇴 요청이 실패하면 안내를 띄우고 로그인 상태를 유지한다', async () => {
    server.use(http.delete('*/api/users/me', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    const { user, router, sheet } = await openWithdraw();
    await user.click(within(sheet).getByRole('button', { name: '회원탈퇴' }));
    expect(await screen.findByRole('status')).toHaveTextContent('탈퇴하지 못했어요');
    expect(router.state.location.pathname).toBe(paths.my);
  });
});

describe('약관 전문', () => {
  it('키에 맞는 문서를 보여 준다', async () => {
    openMy(paths.policy('tos'));
    expect(await screen.findByRole('heading', { name: '서비스 이용약관' }, slow)).toBeInTheDocument();
    expect(screen.getByText('제1조 목적')).toBeInTheDocument();
  });

  it('모르는 키로 열리면 MY로 돌아간다', async () => {
    const { router } = openMy('/my/policies/marketing');
    await expectMy();
    expect(router.state.location.pathname).toBe(paths.my);
  });
});
