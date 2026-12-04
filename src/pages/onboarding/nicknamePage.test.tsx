import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { nicknameProgress } from '@features/auth';
import { mswUserId } from '@test/msw/fixtures/session';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';
import { screenHeading } from '@test/screenHeading';

// 닉네임 단계(ON-06): 기본 정보 다음, 기숙사 인증 전에 한 번만 정한다.
const slow = { timeout: 5000 };

function startAt() {
  setSessionScenario({ session: 'onboarding', stage: 'nickname' });
  const user = userEvent.setup();
  const view = renderWithProviders({ route: paths.entry });
  return { ...view, user };
}

async function expectScreen(screenId: string) {
  return screen.findByRole('heading', { name: screenHeading(screenId) }, slow);
}

beforeEach(() => {
  window.localStorage.clear();
});

describe('닉네임', () => {
  it('닉네임: 정하고 다음을 누르면 인증으로 간다', async () => {
    const { user, router } = startAt();
    await expectScreen('ON-06');
    const next = screen.getByRole('button', { name: '다음' });
    expect(next).toBeDisabled();

    await user.type(screen.getByRole('textbox', { name: '닉네임' }), '이룸이');
    expect(screen.getByText('사용할 수 있는 이름이에요')).toBeInTheDocument();
    expect(next).toBeEnabled();
    await user.click(next);

    // 한 번 더 묻는다. 받침 없는 이름이라 "로".
    const sheet = await screen.findByRole('dialog', { name: '‘이룸이’로 정할까요?' });
    await user.click(within(sheet).getByRole('button', { name: '좋아요' }));

    await expectScreen('ON-05');
    expect(router.state.location.pathname).toBe(paths.onboarding.certification);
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

  it('닉네임: 이미 쓰는 닉네임이면 안내하고 그 화면에 남는다', async () => {
    const { user, router } = startAt();
    await expectScreen('ON-06');
    await user.type(screen.getByRole('textbox', { name: '닉네임' }), '이룸매이트');
    await user.click(screen.getByRole('button', { name: '다음' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '좋아요' }));
    expect(await screen.findByText('이미 쓰고 있는 닉네임이에요')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.onboarding.nickname);
  });


  it('인증 단계에서 고치러 오면 저장된 닉네임이 채워져 있고, 저장하면 인증으로 돌아간다', async () => {
    setSessionScenario({ session: 'onboarding', stage: 'certification' });
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.onboarding.nickname });
    await expectScreen('ON-06');
    const input = await screen.findByDisplayValue('테스트');
    await user.clear(input);
    await user.type(input, '새이름');
    await user.click(screen.getByRole('button', { name: '저장' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '좋아요' }));
    await expectScreen('ON-05');
    expect(router.state.location.pathname).toBe(paths.onboarding.certification);
  });

  it('다른 기기에서 이어 하면(이 기기 표시 없음) 인증 단계여도 닉네임 화면이 다시 나온다', async () => {
    setSessionScenario({ session: 'onboarding', stage: 'certification' });
    nicknameProgress.clear(mswUserId);
    renderWithProviders({ route: paths.entry });
    await expectScreen('ON-06');
    expect(screen.getByRole('textbox', { name: '닉네임' })).toHaveValue('');
  });
});
