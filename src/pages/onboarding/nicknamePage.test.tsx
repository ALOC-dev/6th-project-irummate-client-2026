import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { certificationSkipProgress } from '@features/auth';
import { mswUserId } from '@test/msw/fixtures/session';
import { getSessionScenario, setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';
import { screenHeading } from '@test/screenHeading';

// 닉네임 단계(ON-06): 기숙사 인증(요청 또는 건너뛰기) 다음의 마지막 가입 단계. 한 번 정하면 바꿀 수 없다.
const slow = { timeout: 5000 };

// 인증을 요청하고 닉네임을 아직 정하지 않은 사용자
function startAt() {
  setSessionScenario({ session: 'onboarding', stage: 'nickname' });
  const user = userEvent.setup();
  const view = renderWithProviders({ route: paths.entry });
  return { ...view, user };
}

async function expectScreen(screenId: string) {
  return screen.findByRole('heading', { name: screenHeading(screenId) }, slow);
}

async function confirmNickname(user: ReturnType<typeof userEvent.setup>, value: string) {
  await user.type(screen.getByRole('textbox', { name: '닉네임' }), value);
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '좋아요' }));
}

beforeEach(() => {
  window.localStorage.clear();
});

describe('닉네임', () => {
  it('닉네임: 단계 표시와 뒤로 버튼이 없고, 정하면 심사 중으로 홈에 간다', async () => {
    const { user, router } = startAt();
    await expectScreen('ON-06');
    expect(screen.queryByRole('progressbar', { name: '진행 단계' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '기본 정보 고치기' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '뒤로' })).not.toBeInTheDocument();
    expect(screen.getByText('한 번 정하면 변경할 수 없어요.')).toBeInTheDocument();
    const next = screen.getByRole('button', { name: '다음' });
    expect(next).toBeDisabled();

    await user.type(screen.getByRole('textbox', { name: '닉네임' }), '이룸이');
    expect(screen.getByText('사용할 수 있는 이름이에요')).toBeInTheDocument();
    expect(next).toBeEnabled();
    await user.click(next);

    // 한 번 더 묻는다. 받침 없는 이름이라 "로".
    const sheet = await screen.findByRole('dialog', { name: '‘이룸이’로 정할까요?' });
    expect(sheet).toHaveTextContent('한 번 정하면 변경할 수 없어요.');
    await user.click(within(sheet).getByRole('button', { name: '좋아요' }));

    await expectScreen('HM-01');
    expect(router.state.location.pathname).toBe(paths.home);
    expect(getSessionScenario()).toEqual({ session: 'pending' });
  });

  it('인증을 건너뛰었으면 정한 뒤 미인증으로 홈에 가고, 뒤로가기로 닉네임 화면에 돌아가지 않는다', async () => {
    setSessionScenario({ session: 'onboarding', stage: 'certification' });
    certificationSkipProgress.markCompleted(mswUserId);
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.entry });
    await expectScreen('ON-06');

    await confirmNickname(user, '이룸');

    await expectScreen('HM-01');
    expect(getSessionScenario()).toEqual({ session: 'uncertified' });
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe(paths.home);
  });

  it('닉네임: 길이가 맞지 않으면 안내하고 버튼을 끈다', async () => {
    const { user } = startAt();
    await expectScreen('ON-06');
    const input = screen.getByRole('textbox', { name: '닉네임' });
    await user.type(input, '이');
    expect(screen.getByText('2자 이상 입력해 주세요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다음' })).toBeDisabled();
    await user.type(input, '룸매이트룸매이트룸매');
    expect(screen.getByText('10자까지 입력할 수 있어요')).toBeInTheDocument();
  });

  it('닉네임: 특수문자·띄어쓰기는 안내하고, 다시 입력을 누르면 시트만 닫힌다', async () => {
    const { user } = startAt();
    await expectScreen('ON-06');
    const input = screen.getByRole('textbox', { name: '닉네임' });
    await user.type(input, '이 룸');
    expect(screen.getByText('특수문자와 띄어쓰기는 쓸 수 없어요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다음' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: '지우기' }));
    expect(input).toHaveValue('');
    await user.type(input, '이룸{Enter}');
    const sheet = await screen.findByRole('dialog', { name: '‘이룸’으로 정할까요?' });
    await user.click(within(sheet).getByRole('button', { name: '다시 입력' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('닉네임: 이미 쓰는 닉네임이면(대소문자 무시) 안내하고 그 화면에 남는다', async () => {
    const { user, router } = startAt();
    await expectScreen('ON-06');
    await confirmNickname(user, '이룸매이트');
    expect(await screen.findByText('이미 쓰고 있는 닉네임이에요')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.onboarding.nickname);
  });

  it('다른 기기에서 먼저 정했으면(409 NICKNAME_ALREADY_SET) 단계를 다시 판정해 홈으로 간다', async () => {
    const { user } = startAt();
    await expectScreen('ON-06');
    // 화면을 띄운 뒤 다른 기기에서 닉네임을 정하고 가입을 마쳤다.
    setSessionScenario({ session: 'pending' });
    await confirmNickname(user, '새이름');
    await expectScreen('HM-01');
  });

  it('가입을 마친 사용자가 닉네임 주소를 열면 → 홈', async () => {
    setSessionScenario({ session: 'pending' });
    const { router } = renderWithProviders({ route: paths.onboarding.nickname });
    await expectScreen('HM-01');
    expect(router.state.location.pathname).toBe(paths.home);
  });
});
