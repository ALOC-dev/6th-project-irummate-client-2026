import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { photoPicker, smsComposer } from '@shared/platform';
import { getMswFeatureConsent } from '@test/msw/handlers/featureConsents';
import { mswUserDetail } from '@test/msw/handlers/profile';
import { setSessionScenario, type OnboardingStep } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';
import { screenHeading } from '@test/screenHeading';

// 가입 흐름: 각 화면은 다음 화면을 정하지 않고, 제출 → 세션 재확인 → 단계 재판정으로 이동한다.
const slow = { timeout: 5000 };

function startAt(stage: OnboardingStep) {
  setSessionScenario({ session: 'onboarding', stage });
  const user = userEvent.setup();
  const view = renderWithProviders({ route: paths.entry });
  return { ...view, user };
}

async function expectScreen(screenId: string) {
  return screen.findByRole('heading', { name: screenHeading(screenId) }, slow);
}

beforeEach(() => {
  window.localStorage.clear();
  // jsdom에는 미리보기 주소 함수가 없다.
  URL.createObjectURL = vi.fn(() => 'blob:proof-preview');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('가입 흐름', () => {
  it('약관: 필수에 동의하고 계속하면 소개로 간다', async () => {
    const { user, router } = startAt('terms');
    await expectScreen('ON-02');
    const submit = screen.getByRole('button', { name: '동의하고 계속하기' });
    expect(submit).toBeDisabled();

    await user.click(screen.getByRole('checkbox', { name: /약관 전체 동의/ }));
    await user.click(submit);

    await expectScreen('ON-03');
    expect(router.state.location.pathname).toBe(paths.onboarding.intro);
  });

  it('약관: 보기를 누르면 ?doc= 시트가 열리고 동의하면 닫힌다', async () => {
    const { user, router } = startAt('terms');
    await expectScreen('ON-02');

    await user.click(screen.getAllByRole('button', { name: / 보기$/ })[0]!);
    expect(router.state.location.search).toMatch(/^\?doc=/);
    const sheet = await screen.findByRole('dialog');
    await user.click(within(sheet).getByRole('button', { name: '동의' }));

    await waitFor(() => expect(router.state.location.search).toBe(''));
  });

  it('소개: 다음으로 한 장씩 넘기고, 마지막 장에서는 건너뛰기가 사라지고 시작하기가 나온다', async () => {
    const { user } = startAt('intro');
    await expectScreen('ON-03');
    expect(screen.getByText('서비스 소개 5장 중 1번째')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '다음' }));
    expect(screen.getByText('서비스 소개 5장 중 2번째')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '건너뛰기' }));
    expect(screen.getByText('서비스 소개 5장 중 5번째')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '건너뛰기' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '시작하기' })).toBeEnabled();
  });

  it('소개: 시작하기를 누르면 기본 정보로 가고, 다시 열어도 소개가 나오지 않는다', async () => {
    const { user, router, unmount } = startAt('intro');
    await expectScreen('ON-03');

    await user.click(screen.getByRole('button', { name: '건너뛰기' }));
    const start = screen.getByRole('button', { name: '시작하기' });
    await user.click(start);
    // 문을 잠그는 동안 한 번 더 누르지 못한다.
    expect(start).toBeDisabled();

    await expectScreen('ON-04');
    expect(router.state.location.pathname).toBe(paths.onboarding.profile);
    unmount();

    // 앱을 다시 연 것처럼 처음부터 그린다. 서버 단계는 그대로(소개 완료 표시는 기기에 남음).
    const reopened = renderWithProviders({ route: paths.entry });
    await expectScreen('ON-04');
    expect(reopened.router.state.location.pathname).toBe(paths.onboarding.profile);
  });

  it('기본 정보: 모두 채우고 전화번호 인증을 마쳐야 다음이 켜지고, 누르면 기숙사 인증으로 간다', async () => {
    const { user, router } = startAt('profile');
    await expectScreen('ON-04');
    const next = screen.getByRole('button', { name: '다음' });
    expect(next).toBeDisabled();
    // 화면 안 뒤로가기 버튼은 없다.
    expect(screen.queryByRole('button', { name: '뒤로' })).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('실명'), '김이룸');
    await user.type(screen.getByLabelText('나이'), '21');
    await user.click(screen.getByRole('radio', { name: '여' }));
    await user.type(screen.getByLabelText('전화번호'), '01012345678');
    await user.type(screen.getByLabelText('학번'), '2026920000');
    await user.selectOptions(screen.getByLabelText('학과'), '컴퓨터과학부');
    expect(screen.getByLabelText('전화번호')).toHaveValue('010-1234-5678');
    // 전화번호 인증 전에는 다음으로 갈 수 없다.
    expect(next).toBeDisabled();

    // 문자 앱을 여는 대신 기록만 하고, 돌아온 것처럼 화면 표시 이벤트를 보낸다(가짜 서버는 문자가 도착한 것으로 본다).
    const openSms = vi.spyOn(smsComposer, 'open').mockImplementation(() => {});
    await user.click(screen.getByRole('button', { name: '문자로 인증' }));
    await screen.findByRole('region', { name: '인증 문자 보내기' });
    expect(openSms).toHaveBeenCalledTimes(1);
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
    await screen.findByText('전화번호 인증을 마쳤습니다.');
    expect(next).toBeEnabled();
    await user.click(next);

    await expectScreen('ON-05');
    expect(router.state.location.pathname).toBe(paths.onboarding.certification);
  });

  it('기본 정보: 14세 미만이면 문구를 보이고 버튼을 끈다', async () => {
    const { user } = startAt('profile');
    await expectScreen('ON-04');

    await user.type(screen.getByLabelText('나이'), '13');

    expect(screen.getByText('14세 미만은 가입할 수 없습니다.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다음' })).toBeDisabled();
  });

  it('인증: 처음 들어오면 예시 시트가 열리고, 사진을 골라 요청하면 토스트 뒤 닉네임으로 간다', async () => {
    vi.spyOn(photoPicker, 'pickOne').mockResolvedValue(new File(['x'], 'room.png', { type: 'image/png' }));
    const { user, router } = startAt('certification');
    await expectScreen('ON-05');

    const sheet = await screen.findByRole('dialog', { name: '이렇게 캡처해 주세요' });
    expect(router.state.location.search).toBe('?example=1');
    await user.click(within(sheet).getByRole('button', { name: '확인했어요' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: /앨범에서 선택/ }));
    await screen.findByRole('img', { name: '업로드한 합격 화면' });
    await user.click(screen.getByRole('button', { name: '인증 요청 보내기' }));
    const consent = await screen.findByRole('dialog', { name: '기숙사 인증 이미지 수집·이용 동의' });
    await user.click(await within(consent).findByRole('checkbox'));
    await user.click(within(consent).getByRole('button', { name: '동의하고 계속하기' }));
    await waitFor(() => expect(getMswFeatureConsent('CERTIFICATION_COLLECTION').status).toBe('AGREED'));

    expect(await screen.findByText('인증 요청을 보냈어요. 끝나면 알려드릴게요', undefined, slow)).toBeInTheDocument();
    await expectScreen('ON-06');
    expect(router.state.location.pathname).toBe(paths.onboarding.nickname);
  });

  it('인증: 허용되지 않는 사진은 고르자마자 거부한다', async () => {
    window.localStorage.setItem('irummate.proofExampleSeen', 'true');
    vi.spyOn(photoPicker, 'pickOne').mockResolvedValue(new File(['x'], 'a.gif', { type: 'image/gif' }));
    const { user } = startAt('certification');
    await expectScreen('ON-05');

    await user.click(screen.getByRole('button', { name: /앨범에서 선택/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('JPG·PNG·WEBP 형식의 사진만 올릴 수 있어요.');
    expect(screen.getByRole('button', { name: '인증 요청 보내기' })).toBeDisabled();
  });

  it('인증: 단계 표시는 2/2이고, 뒤로 가면 저장된 기본 정보가 채워진 채 고칠 수 있다', async () => {
    window.localStorage.setItem('irummate.proofExampleSeen', 'true');
    const { user, router } = startAt('certification');
    await expectScreen('ON-05');
    expect(screen.getByRole('progressbar', { name: '진행 단계' })).toHaveAttribute('aria-valuetext', '2단계 중 2단계');

    await user.click(screen.getByRole('button', { name: '기본 정보 고치기' }));

    await expectScreen('ON-04');
    expect(router.state.location.pathname).toBe(paths.onboarding.profile);
    expect(await screen.findByDisplayValue(mswUserDetail.realName)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '저장' })).toBeEnabled();
    // 고치러 온 화면에도 뒤로가기 버튼은 없다(저장하면 인증으로 돌아간다).
    expect(screen.queryByRole('button', { name: '뒤로' })).not.toBeInTheDocument();
  });

  it('이미 끝낸 단계 주소로 들어가면 현재 단계로 돌아온다', async () => {
    setSessionScenario({ session: 'onboarding', stage: 'certification' });
    const { router } = renderWithProviders({ route: paths.onboarding.terms });

    await expectScreen('ON-05');
    expect(router.state.location.pathname).toBe(paths.onboarding.certification);
  });
});
