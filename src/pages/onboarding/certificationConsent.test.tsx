import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { photoPicker } from '@shared/platform';
import { getMswFeatureConsent, setMswFeatureConsent } from '@test/msw/handlers/featureConsents';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';
import { renderWithProviders } from '@test/renderWithProviders';

const slow = { timeout: 5000 };
const SHEET = { name: '기숙사 인증 이미지 수집·이용 동의' };
const CONSENTS = '*/api/privacy/consents/me';
const CHANGE = '*/api/privacy/consents/CERTIFICATION_COLLECTION';

let uploads = 0;

beforeEach(() => {
  uploads = 0;
  window.localStorage.setItem('irummate.proofExampleSeen', 'true');
  URL.createObjectURL = vi.fn(() => 'blob:proof-preview');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(photoPicker, 'pickOne').mockResolvedValue(new File(['x'], 'room.png', { type: 'image/png' }));
  setSessionScenario({ session: 'uncertified' });
  server.events.on('request:start', ({ request }) => {
    if (request.url.includes('/presigned-url')) uploads += 1;
  });
});

afterEach(() => {
  server.events.removeAllListeners('request:start');
  window.localStorage.clear();
});

async function openFromMatch() {
  const user = userEvent.setup();
  const view = renderWithProviders({ route: paths.match });
  await user.click(await screen.findByRole('button', { name: '기숙사 인증하기' }, slow));
  await pickPhoto(user);
  return { ...view, user };
}

async function pickPhoto(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /앨범에서 선택/ }, slow));
  await screen.findByRole('img', { name: '업로드한 합격 화면' });
}

const send = () => screen.getByRole('button', { name: '인증 요청 보내기' });

describe('기숙사 인증 동의 시트', () => {
  it('동의서 제목과 동의 문장은 한 번씩만 보인다', async () => {
    renderWithProviders({ route: `${paths.onboarding.certification}?consent=1` });
    const sheet = await screen.findByRole('dialog', SHEET, slow);
    await within(sheet).findByRole('checkbox');

    expect(within(sheet).getAllByText(SHEET.name)).toHaveLength(1);
    expect(within(sheet).getAllByText(/기숙사 인증 자료의 수집·이용에 동의합니다/)).toHaveLength(1);
  });

  it('동의를 저장하는 중에 시트를 닫으면 화면에 그대로 머물고 사진을 보내지 않는다', async () => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.put(CHANGE, async () => { await gate; }));
    const { router, user } = await openFromMatch();
    await user.click(send());
    const sheet = await screen.findByRole('dialog', SHEET);
    await user.click(await within(sheet).findByRole('checkbox'));
    await user.click(within(sheet).getByRole('button', { name: '동의하고 계속하기' }));
    await user.click(within(sheet).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(router.state.location.search).toBe(''));

    release();
    await waitFor(() => expect(getMswFeatureConsent('CERTIFICATION_COLLECTION').status).toBe('AGREED'));
    await act(() => delay(100));

    expect(router.state.location.pathname).toBe(paths.onboarding.certification);
    expect(uploads).toBe(0);
  });

  it('동의 상태를 읽기 전에 눌렀는데 이미 동의했으면 빈 시트로 멈추지 않고 이어서 보낸다', async () => {
    setMswFeatureConsent('CERTIFICATION_COLLECTION', 'AGREED');
    let release = () => {};
    const gate = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.get(CONSENTS, async () => { await gate; }));
    const { user } = await openFromMatch();
    await user.click(send());
    await screen.findByRole('dialog', SHEET);

    release();

    await waitFor(() => expect(uploads).toBe(1), slow);
  });

  it('사진 없이 열린 시트에서 동의한 뒤 사진을 고르면, 누르기 전에는 보내지 않는다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: `${paths.onboarding.certification}?consent=1` });
    const sheet = await screen.findByRole('dialog', SHEET, slow);
    await user.click(await within(sheet).findByRole('checkbox'));
    await user.click(within(sheet).getByRole('button', { name: '동의하고 계속하기' }));
    await waitFor(() => expect(screen.queryByRole('dialog', SHEET)).not.toBeInTheDocument());

    await pickPhoto(user);
    await act(() => delay(100));

    expect(uploads).toBe(0);
  });

  it('다른 기기에서 철회해 서버가 막으면(403) 상태를 다시 읽고, 다시 누를 때 동의를 받는다', async () => {
    setMswFeatureConsent('CERTIFICATION_COLLECTION', 'AGREED');
    const { user } = await openFromMatch();
    setMswFeatureConsent('CERTIFICATION_COLLECTION', 'WITHDRAWN');
    await user.click(send());
    await waitFor(() => expect(uploads).toBe(1));
    await act(() => delay(100));

    await user.click(send());

    expect(await screen.findByRole('dialog', SHEET)).toBeInTheDocument();
    expect(uploads).toBe(1);
  });
});

