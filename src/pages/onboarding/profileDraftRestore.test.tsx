import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { USER_INPUT_STORAGE_PREFIXES } from '@shared/config/deviceStorage';
import { smsComposer } from '@shared/platform';
import { mswUserId } from '@test/msw/fixtures/session';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';
import { screenHeading } from '@test/screenHeading';

// 문자 앱에 다녀오는 사이 기기 메모리가 부족해 앱이 끝나도, 다시 열면 입력값과 인증 진행이 이어진다(ADR 0029 결정 11).
const slow = { timeout: 5000 };
const DRAFT_KEY = `${USER_INPUT_STORAGE_PREFIXES.basicInfoDraft}${mswUserId}`;

async function expectScreen(screenId: string) {
  return screen.findByRole('heading', { name: screenHeading(screenId) }, slow);
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('기본 정보 임시 저장', () => {
  it('인증을 시작한 뒤 앱이 끝나도, 다시 열면 입력값과 안내 카드가 그대로 있고, 인증 확인을 눌러 다음으로 갈 수 있다', async () => {
    setSessionScenario({ session: 'onboarding', stage: 'profile' });
    const user = userEvent.setup();
    const first = renderWithProviders({ route: paths.entry });
    await expectScreen('ON-04');

    await user.type(screen.getByLabelText('실명'), '김이룸');
    await user.type(screen.getByLabelText('나이'), '21');
    await user.click(screen.getByRole('radio', { name: '여' }));
    await user.type(screen.getByLabelText('전화번호'), '01012345678');
    await user.type(screen.getByLabelText('학번'), '2026920000');
    await user.selectOptions(screen.getByLabelText('학과'), '컴퓨터과학부');
    expect(window.localStorage.getItem(DRAFT_KEY)).toBeNull(); // 인증을 시작하기 전에는 남기지 않는다.

    const openSms = vi.spyOn(smsComposer, 'open').mockImplementation(() => {});
    await user.click(screen.getByRole('button', { name: '문자로 인증' }));
    await waitFor(() => expect(openSms).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(window.localStorage.getItem(DRAFT_KEY)).not.toBeNull());
    // 문자 앱에 있는 동안 앱이 끝난 것처럼 지우고(복귀 알림 없음) 처음부터 다시 그린다.
    first.unmount();

    const reopened = renderWithProviders({ route: paths.entry });
    await expectScreen('ON-04');
    expect(screen.getByLabelText('실명')).toHaveValue('김이룸');
    expect(screen.getByLabelText('전화번호')).toHaveValue('010-1234-5678');
    expect(screen.getByLabelText('학과')).toHaveValue('컴퓨터과학부');
    // 다시 열어도 자동으로 확인하지 않는다.
    expect(screen.queryByText('전화번호 인증 완료')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '인증 확인' }));
    await screen.findByText('전화번호 인증 완료', undefined, slow);

    await user.click(screen.getByRole('button', { name: '다음' }));
    await expectScreen('ON-05');
    expect(reopened.router.state.location.pathname).toBe(paths.onboarding.certification);
    expect(window.localStorage.getItem(DRAFT_KEY)).toBeNull(); // 저장에 성공하면 지운다.
  });

  it('인증을 시작한 뒤 전화번호를 고치면 지우고, 원래 번호로 되돌리면 다시 남긴다', async () => {
    setSessionScenario({ session: 'onboarding', stage: 'profile' });
    const user = userEvent.setup();
    renderWithProviders({ route: paths.entry });
    await expectScreen('ON-04');

    const phone = screen.getByLabelText('전화번호');
    await user.type(phone, '01012345678');
    vi.spyOn(smsComposer, 'open').mockImplementation(() => {});
    await user.click(screen.getByRole('button', { name: '문자로 인증' }));
    await waitFor(() => expect(window.localStorage.getItem(DRAFT_KEY)).not.toBeNull());

    await user.type(phone, '{Backspace}');
    await waitFor(() => expect(window.localStorage.getItem(DRAFT_KEY)).toBeNull());

    await user.type(phone, '8');
    await waitFor(() => expect(window.localStorage.getItem(DRAFT_KEY)).not.toBeNull());
  });
});
