import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';

import { oneTimeToast } from '../oneTimeToast';

beforeEach(() => {
  setSessionScenario({ session: 'certified' });
});

describe('매칭 탭의 한 번 읽는 안내', () => {
  it('설문 화면이 넘긴 안내를 한 번 보이고 지운다', async () => {
    oneTimeToast.put('설문을 수정했어요. 추천이 업데이트돼요');
    renderWithProviders({ route: paths.match });
    expect(await screen.findByText('설문을 수정했어요. 추천이 업데이트돼요', undefined, { timeout: 5000 })).toBeInTheDocument();
    expect(oneTimeToast.take()).toBeNull();
  });
});

describe('매칭 탭 당겨서 새로고침', () => {
  it('맨 위에서 아래로 당겼다 놓으면 추천 목록과 매칭 일정, 안 읽은 알림 수를 다시 받는다', async () => {
    renderWithProviders({ route: paths.match });
    const target = await screen.findByText(/추천 카드가 도착했어요/, undefined, { timeout: 5000 });
    const requested: string[] = [];
    const record = ({ request }: { request: Request }) => requested.push(new URL(request.url).pathname);
    server.events.on('request:start', record);
    fireEvent.touchStart(target, { touches: [{ clientX: 200, clientY: 200 }] });
    fireEvent.touchMove(target, { touches: [{ clientX: 200, clientY: 360 }] });
    fireEvent.touchEnd(target, { touches: [] });
    await waitFor(() => expect(requested).toEqual(expect.arrayContaining([
      expect.stringMatching(/matching\/config/),
      expect.stringMatching(/matching\/status/),
      expect.stringMatching(/notifications/),
    ])));
    server.events.removeListener('request:start', record);
  });
});
