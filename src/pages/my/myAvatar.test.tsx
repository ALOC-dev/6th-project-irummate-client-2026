import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { fail, ok } from '@test/msw/handlers/envelope';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';
import { screenHeading } from '@test/screenHeading';

const slow = { timeout: 5000 };

async function openMy() {
  setSessionScenario({ session: 'certified' });
  const user = userEvent.setup();
  const rendered = renderWithProviders({ route: paths.my });
  await screen.findByRole('heading', { name: screenHeading('MY-01') }, slow);
  const card = await screen.findByRole('region', { name: '학생증 프로필' });
  return { ...rendered, user, card };
}

function cardImage(card: HTMLElement) {
  return within(card).getByRole('button', { name: '프로필 사진 바꾸기' }).querySelector('img');
}

describe('MY 프로필 사진(이루매)', () => {
  it('고르지 않았으면 기본 이루매를 보이고, 사진을 누르면 ?edit=avatar로 시트가 열린다', async () => {
    const { user, card, router } = await openMy();
    const button = await within(card).findByRole('button', { name: '프로필 사진 바꾸기' });
    expect(cardImage(card)?.getAttribute('src')).toMatch(/^\/brand\/avatars\//);

    await user.click(button);
    expect(router.state.location.search).toBe('?edit=avatar');
    const sheet = await screen.findByRole('dialog', { name: '프로필 사진' });
    expect(within(sheet).getAllByRole('button', { name: /^이루매 \d+$/ })).toHaveLength(53);
    expect(within(sheet).getByRole('button', { name: '저장' })).toBeDisabled();
  });

  it('이루매를 골라 저장하면 시트가 닫히고 카드에 그 이루매가 보인다', async () => {
    const { user, card, router } = await openMy();
    await user.click(await within(card).findByRole('button', { name: '프로필 사진 바꾸기' }));
    const sheet = await screen.findByRole('dialog', { name: '프로필 사진' });

    await user.click(within(sheet).getByRole('button', { name: '이루매 7' }));
    expect(within(sheet).getByRole('button', { name: '이루매 7' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(within(sheet).getByRole('button', { name: '저장' }));

    expect(await screen.findByText('프로필 사진을 바꿨어요')).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.search).toBe(''));
    await waitFor(() => expect(cardImage(card)).toHaveAttribute('src', '/brand/profile-avatars/profile-avatar-7.webp'));
  });

  it('서버 값이 카카오 사진 URL이면 보여 주지 않고 기본 이루매를 보인다', async () => {
    server.use(
      http.get('*/api/users/me', () => ok({ nickname: '이룸', profileImageUrl: 'http://k.kakaocdn.net/dn/a/img.jpg', detail: null })),
    );
    const { card } = await openMy();
    await waitFor(() => expect(cardImage(card)?.getAttribute('src')).toMatch(/^\/brand\/avatars\//));
  });

  it('저장에 실패하면 시트에 안내를 보이고 닫지 않는다', async () => {
    server.use(http.patch('*/api/users/me', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    const { user, card } = await openMy();
    await user.click(await within(card).findByRole('button', { name: '프로필 사진 바꾸기' }));
    const sheet = await screen.findByRole('dialog', { name: '프로필 사진' });
    await user.click(within(sheet).getByRole('button', { name: '이루매 3' }));
    await user.click(within(sheet).getByRole('button', { name: '저장' }));

    expect(await within(sheet).findByRole('alert')).toHaveTextContent('프로필 사진을 바꾸지 못했어요');
    expect(screen.getByRole('dialog', { name: '프로필 사진' })).toBeInTheDocument();
  });
});
