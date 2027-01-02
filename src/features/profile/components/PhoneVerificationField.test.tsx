import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { registerAuthHandlers } from '@shared/api';
import { smsComposer } from '@shared/platform';
import { mswAccessToken } from '@test/msw/fixtures/session';
import {
  MSW_PHONE_VERIFICATION_RECIPIENT,
  MSW_PHONE_NUMBER_IN_USE,
  MSW_UNAVAILABLE_PHONE_NUMBER,
  setMswSmsReceived,
} from '@test/msw/handlers/phoneVerification';

import { usePhoneVerification } from '../hooks/usePhoneVerification';
import { PHONE_VERIFICATION_MESSAGES as M } from '../model/phoneVerification';
import { PhoneVerificationField } from './PhoneVerificationField';

// 기본 정보 화면처럼 전화번호 값을 들고 있고, 인증을 마쳤는지·인증 ID를 바깥에 보인다.
function Harness({ savedPhoneNumber = null }: { savedPhoneNumber?: string | null }) {
  const [phoneNumber, setPhoneNumber] = useState(savedPhoneNumber ?? '');
  const verification = usePhoneVerification({ phoneNumber, savedPhoneNumber });
  return (
    <>
      <PhoneVerificationField phoneNumber={phoneNumber} onPhoneNumberChange={setPhoneNumber} verification={verification} />
      <p data-testid="ready">{verification.view.ready ? 'ready' : 'not-ready'}</p>
      <p data-testid="verification-id">{verification.view.verificationId ?? ''}</p>
    </>
  );
}

const openSms = vi.fn();

function setup(props: { savedPhoneNumber?: string | null } = {}) {
  // 가짜 시계를 쓰는 시험에서도 입력이 멈추지 않게 지연 없이 입력한다.
  const user = userEvent.setup({ delay: null });
  render(<Harness {...props} />);
  return { user };
}

// 문자 앱에서 돌아옴(웹은 화면이 다시 보일 때로 대신한다)
function returnToApp() {
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

async function startWith(user: ReturnType<typeof userEvent.setup>, digits = '01012345678') {
  await user.type(screen.getByLabelText('전화번호'), digits);
  await user.click(screen.getByRole('button', { name: '문자로 인증' }));
  return screen.findByRole('region', { name: '인증 문자 보내기' });
}

const ready = () => screen.getByTestId('ready');

beforeEach(() => {
  registerAuthHandlers({
    getAccessToken: () => mswAccessToken,
    setAccessToken: () => {},
    clearAccessToken: () => {},
    onAuthExpired: () => {},
    onTokenRefreshed: () => {},
  });
  vi.spyOn(smsComposer, 'open').mockImplementation(openSms);
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  openSms.mockReset();
});

describe('PhoneVerificationField', () => {
  it('번호를 다 채워야 문자로 인증 버튼이 켜지고, 인증번호 입력칸은 없다', async () => {
    const { user } = setup();
    const button = screen.getByRole('button', { name: '문자로 인증' });
    expect(button).toBeDisabled();

    await user.type(screen.getByLabelText('전화번호'), '0101234567');
    expect(button).toBeDisabled();
    await user.type(screen.getByLabelText('전화번호'), '8');
    expect(button).toBeEnabled();
    expect(screen.queryByLabelText('인증번호')).not.toBeInTheDocument();
  });

  it('문자로 인증을 누르면 받는 번호·본문이 채워진 문자 앱을 열고, 안내 카드와 빨간 남은 시간을 보인다', async () => {
    const { user } = setup();
    const card = await startWith(user);

    expect(openSms).toHaveBeenCalledWith({ to: MSW_PHONE_VERIFICATION_RECIPIENT, body: expect.stringMatching(/^이룸매이트 /) });
    expect(within(card).getByText(M.guide)).toBeInTheDocument();
    expect(within(card).getByText('5:00')).toHaveClass('text-danger');
    expect(within(card).getByRole('button', { name: '문자 보내기' })).toBeEnabled();
    // 카드가 열린 동안 "문자로 인증"은 꺼 둔다.
    expect(screen.getByRole('button', { name: '문자로 인증' })).toBeDisabled();
  });

  it('수신 번호·보낼 내용은 접어 두고, "수신 번호, 보낼 내용 확인하기"를 누르면 펼친다', async () => {
    const { user } = setup();
    const card = await startWith(user);
    const toggle = within(card).getByRole('button', { name: '수신 번호, 보낼 내용 확인하기' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(card).queryByText(MSW_PHONE_VERIFICATION_RECIPIENT)).not.toBeInTheDocument();

    await user.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(card).getByText(MSW_PHONE_VERIFICATION_RECIPIENT)).toBeInTheDocument();
    expect(within(card).getByText(openSms.mock.calls[0]![0].body)).toBeInTheDocument();
    expect(within(card).getByText(M.keepBody)).toBeInTheDocument();
  });

  it('문자 앱에서 돌아와도 자동으로 확인하지 않고, 인증 확인을 누르면 확인해 인증을 마친다', async () => {
    const { user } = setup();
    const card = await startWith(user);

    returnToApp();
    expect(screen.queryByText(M.verified)).not.toBeInTheDocument();
    expect(ready()).toHaveTextContent('not-ready');

    await user.click(within(card).getByRole('button', { name: '인증 확인' }));

    expect(await screen.findByText(M.verified)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '인증 문자 보내기' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '인증 완료' })).toBeDisabled();
    expect(ready()).toHaveTextContent('ready');
    expect(screen.getByTestId('verification-id')).not.toBeEmptyDOMElement();
  });

  it('아직 도착하지 않았으면 남은 횟수를 문구 앞에 붉고 굵게 보이고, 5초 뒤 인증 확인을 다시 누를 수 있다', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    setMswSmsReceived(false);
    const { user } = setup();
    const card = await startWith(user);
    const confirm = within(card).getByRole('button', { name: '인증 확인' });
    await user.click(confirm);

    const result = await within(card).findByText(M.pending);
    expect(result).toHaveTextContent(`(남은 횟수: 4/5) ${M.pending}`);
    expect(within(result).getByText('(남은 횟수: 4/5)')).toHaveClass('font-medium', 'text-danger');
    expect(confirm).toBeDisabled();

    act(() => vi.advanceTimersByTime(5_000));
    expect(confirm).toBeEnabled();
    await user.click(confirm);
    expect(await within(card).findByText('(남은 횟수: 3/5)')).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(5_000));
    setMswSmsReceived(true);
    await user.click(confirm);

    expect(await screen.findByText(M.verified)).toBeInTheDocument();
    expect(ready()).toHaveTextContent('ready');
  });

  it('5분이 지나면 카드를 닫고 만료를 안내하며, 문자로 인증을 다시 할 수 있다', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    const { user } = setup();
    const card = await startWith(user);
    expect(within(card).getByText('5:00')).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(1_000));
    expect(within(card).getByText('4:59')).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(299_000));
    expect(screen.queryByRole('region', { name: '인증 문자 보내기' })).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(M.expired);
    expect(screen.getByRole('button', { name: '문자로 인증' })).toBeEnabled();
  });

  it('문자 보내기는 같은 번호·본문으로 문자 앱을 다시 연다', async () => {
    const { user } = setup();
    const card = await startWith(user);

    await user.click(within(card).getByRole('button', { name: '문자 보내기' }));

    expect(openSms).toHaveBeenCalledTimes(2);
    expect(openSms.mock.calls[1]).toEqual(openSms.mock.calls[0]);
  });

  it('복사 버튼은 수신 번호를 복사하고 복사됨으로 바뀐다', async () => {
    const { user } = setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const card = await startWith(user);
    await user.click(within(card).getByRole('button', { name: '수신 번호, 보낼 내용 확인하기' }));

    await user.click(within(card).getByRole('button', { name: '수신 번호 복사' }));

    expect(writeText).toHaveBeenCalledWith(MSW_PHONE_VERIFICATION_RECIPIENT);
    expect(await within(card).findByText('복사됨')).toBeInTheDocument();
  });

  it('인증을 쓸 수 없으면(503) 안내하고 문자 앱을 열지 않는다', async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText('전화번호'), MSW_UNAVAILABLE_PHONE_NUMBER.replaceAll('-', ''));
    await user.click(screen.getByRole('button', { name: '문자로 인증' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(M.unavailable);
    expect(openSms).not.toHaveBeenCalled();
  });

  it('다른 계정이 쓰는 번호면(409) 안내하고 문자 앱을 열지 않으며, 번호를 고치면 문구가 사라진다', async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText('전화번호'), MSW_PHONE_NUMBER_IN_USE.replaceAll('-', ''));
    await user.click(screen.getByRole('button', { name: '문자로 인증' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(M.phoneInUse);
    expect(openSms).not.toHaveBeenCalled();
    expect(screen.queryByRole('region', { name: '인증 문자 보내기' })).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('전화번호'), '{Backspace}8');
    expect(screen.queryByText(M.phoneInUse)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '문자로 인증' })).toBeEnabled();
  });

  it('인증을 마친 뒤 번호를 고치면 다시 인증해야 한다', async () => {
    const { user } = setup();
    const card = await startWith(user);
    await user.click(within(card).getByRole('button', { name: '인증 확인' }));
    await screen.findByText(M.verified);

    await user.type(screen.getByLabelText('전화번호'), '{Backspace}9');

    expect(ready()).toHaveTextContent('not-ready');
    expect(screen.getByTestId('verification-id')).toBeEmptyDOMElement();
    expect(screen.getByRole('button', { name: '문자로 인증' })).toBeEnabled();
    expect(screen.queryByText(M.verified)).not.toBeInTheDocument();
  });

  it('고치러 왔고 저장된 번호 그대로면 인증 없이 통과한다', () => {
    setup({ savedPhoneNumber: '010-1234-5678' });
    expect(ready()).toHaveTextContent('ready');
    expect(screen.getByRole('button', { name: '인증 완료' })).toBeDisabled();
  });
});
