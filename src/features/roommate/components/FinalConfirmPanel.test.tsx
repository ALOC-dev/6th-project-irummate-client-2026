import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { fail } from '@test/msw/handlers/envelope';
import { setMswFeatureConsent } from '@test/msw/handlers/featureConsents';
import { getMswCardStatus } from '@test/msw/handlers/roommate';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';

import { FinalConfirmPanel, type FinalConfirmPanelProps } from './FinalConfirmPanel';

function renderPanel(props: Partial<FinalConfirmPanelProps> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const onConfirmed = vi.fn();
  const { container } = render(
    <QueryClientProvider client={client}>
      <FinalConfirmPanel
        partnerId="mate-prev-1"
        partnerName="지아"
        matchStatus="HEART_MATCHED"
        confirmedByMe={false}
        canConfirm
        onConfirmed={onConfirmed}
        contactConsent={{ available: true, grant: 'pair/0/1', content: <p>동의 안내</p>, refresh: () => {} }}
        {...props}
      />
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), onConfirmed, container };
}

beforeEach(() => {
  // 로그인된 상태 흉내: 통신 계층이 MSW 접근 토큰을 붙이게 한다(auth feature 없이).
  registerAuthHandlers({
    getAccessToken: () => mswAccessToken,
    setAccessToken: () => {},
    clearAccessToken: () => {},
    onAuthExpired: () => {},
    onTokenRefreshed: () => {},
  });
  setSessionScenario({ session: 'certified' });
  setMswFeatureConsent('CONTACT_PROVISION', 'AGREED');
});

describe('FinalConfirmPanel', () => {
  it('확정하기 → 확인 시트에서 확정하면 서버에 보내고 시트를 닫은 뒤 onConfirmed를 부른다', async () => {
    const { user, onConfirmed } = renderPanel();
    expect(screen.getByText('룸메이트로 확정할까요?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '확정하기' }));
    const sheet = await screen.findByRole('dialog', { name: '지아님을 룸메이트로 확정할까요?' });
    expect(sheet).toHaveTextContent('둘 다 확정한 뒤에는 거절할 수 없어요');

    await user.click(screen.getAllByRole('button', { name: '확정하기' }).at(-1)!);

    await waitFor(() => expect(onConfirmed).toHaveBeenCalledTimes(1));
    expect(getMswCardStatus('mate-prev-1')).toBe('CONFIRM_PENDING');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('확정에 실패하면 시트에 문구를 보이고 onConfirmed는 부르지 않는다', async () => {
    server.use(http.patch('*/api/matching/requests/confirm', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    const { user, onConfirmed } = renderPanel();

    await user.click(screen.getByRole('button', { name: '확정하기' }));
    await screen.findByRole('dialog');
    await user.click(screen.getAllByRole('button', { name: '확정하기' }).at(-1)!);

    expect(await screen.findByRole('alert')).toHaveTextContent('확정하지 못했어요');
    expect(onConfirmed).not.toHaveBeenCalled();
  });

  it('상태가 이미 바뀌었으면(409) 안내하고 방 정보를 다시 받게 한다', async () => {
    server.use(http.patch('*/api/matching/requests/confirm', () => fail(409, 'NOT_CONFIRMABLE_STATUS', '확정할 수 없는 상태입니다.')));
    const { user, onConfirmed } = renderPanel();

    await user.click(screen.getByRole('button', { name: '확정하기' }));
    await screen.findByRole('dialog');
    await user.click(screen.getAllByRole('button', { name: '확정하기' }).at(-1)!);

    expect(await screen.findByRole('alert')).toHaveTextContent('매칭 상태가 바뀌었어요');
    expect(onConfirmed).toHaveBeenCalledTimes(1);
  });

  it('상대가 먼저 확정했으면 그 사실을 알리고 확정 버튼을 보인다', () => {
    renderPanel({ partnerId: 'mate-prev-2', partnerName: '태린', matchStatus: 'CONFIRM_PENDING' });
    expect(screen.getByText('태린님이 먼저 룸메이트로 확정했어요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '확정하기' })).toBeInTheDocument();
  });

  it('내가 확정했으면 기다림 안내만 보인다', () => {
    renderPanel({ partnerId: 'mate-prev-2', partnerName: '태린', matchStatus: 'CONFIRM_PENDING', confirmedByMe: true, canConfirm: false });
    expect(screen.getByText('상대의 확정을 기다리고 있어요')).toBeInTheDocument();
    expect(screen.getByText('태린님도 확정하면 룸메이트로 확정돼요')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('둘 다 확정했으면 연락처 보기로 상대 연락처를 연다', async () => {
    const { user } = renderPanel({ partnerId: 'mate-prev-3', matchStatus: 'FINAL_CONFIRMED', confirmedByMe: true, canConfirm: false });
    expect(screen.getByText('룸메이트로 확정됐어요')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '연락처 보기' }));

    const phone = await screen.findByRole('link', { name: '010-0000-0000' });
    expect(phone).toHaveAttribute('href', 'tel:01000000000');
    expect(screen.getByText('가짜상대')).toBeInTheDocument();
  });

  it('연락처를 못 불러오면 다시 시도할 수 있다', async () => {
    server.use(
      http.get('*/api/matching/requests/:receiverId/contact', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류'), { once: true }),
    );
    const { user } = renderPanel({ partnerId: 'mate-prev-3', matchStatus: 'FINAL_CONFIRMED', confirmedByMe: true, canConfirm: false });

    await user.click(screen.getByRole('button', { name: '연락처 보기' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('연락처를 불러오지 못했어요');
    await user.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByRole('link', { name: '010-0000-0000' })).toBeInTheDocument();
  });

  it('둘 다 동의하기 전에는 연락처를 부르지 않고 동의 안내를 보인다', async () => {
    const requested = vi.fn();
    server.use(http.get('*/api/matching/requests/:receiverId/contact', () => { requested(); return fail(403, 'CONTACT_UNAVAILABLE', ''); }));
    const refresh = vi.fn();
    const { user } = renderPanel({
      partnerId: 'mate-prev-3',
      matchStatus: 'FINAL_CONFIRMED',
      contactConsent: { available: false, grant: '', content: <p>동의 안내</p>, refresh },
    });

    await user.click(screen.getByRole('button', { name: '연락처 보기' }));

    expect(await screen.findByText('동의 안내')).toBeInTheDocument();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(requested).not.toHaveBeenCalled();
  });

  it('확정과 상관없는 상태면 아무것도 그리지 않는다', () => {
    const { container } = renderPanel({ matchStatus: 'CLOSED', canConfirm: false });
    expect(container).toBeEmptyDOMElement();
  });
});
