import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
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
