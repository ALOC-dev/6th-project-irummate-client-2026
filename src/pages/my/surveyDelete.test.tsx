import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { fail } from '@test/msw/handlers/envelope';
import { hasMswFeatureConsent } from '@test/msw/handlers/featureConsents';
import { getMswSurvey, setMswMatchingPhase } from '@test/msw/handlers/roommateSurvey';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';
import { renderWithProviders } from '@test/renderWithProviders';

const open = async () => {
  renderWithProviders({ route: `${paths.my}?settings=privacy` });
  return screen.findByRole('region', { name: '설문 답변 삭제' });
};

describe('설문 답변 삭제', () => {
  beforeEach(() => setSessionScenario({ session: 'certified' }));

  it('자기소개만 지우면 다른 답변과 동의는 그대로다(수정 기간이 끝나도 됨)', async () => {
    const user = userEvent.setup();
    setMswMatchingPhase('ended');
    const panel = await open();
    await user.click(within(panel).getByRole('button', { name: '자기소개만 삭제' }));
    expect(getMswSurvey()?.introduce).not.toBe('');
    await user.click(within(panel).getByRole('button', { name: '삭제하기' }));

    await waitFor(() => expect(getMswSurvey()?.introduce).toBe(''));
    expect(getMswSurvey()?.answers.bedtime).toBe(3);
    expect(hasMswFeatureConsent('SURVEY_INTRO_COLLECTION')).toBe(true);
    await waitFor(() => expect(within(panel).queryByRole('button', { name: '자기소개만 삭제' })).not.toBeInTheDocument());
  });

  it('전체를 지우면 항목이 사라지고 설문 동의는 남는다', async () => {
    const user = userEvent.setup();
    const panel = await open();
    await user.click(within(panel).getByRole('button', { name: '설문 전체 삭제' }));
    await user.click(within(panel).getByRole('button', { name: '삭제하기' }));

    await waitFor(() => expect(getMswSurvey()).toBeNull());
    await waitFor(() => expect(screen.queryByRole('region', { name: '설문 답변 삭제' })).not.toBeInTheDocument());
    expect(hasMswFeatureConsent('SURVEY_COLLECTION')).toBe(true);
  });

  it('서버가 거절하면 지운 것처럼 보이지 않고 알린다', async () => {
    const user = userEvent.setup();
    server.use(http.delete('*/api/surveys/me', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    const panel = await open();
    await user.click(within(panel).getByRole('button', { name: '설문 전체 삭제' }));
    await user.click(within(panel).getByRole('button', { name: '삭제하기' }));

    expect(await within(panel).findByText('삭제하지 못했어요. 잠시 후 다시 시도해 주세요')).toBeInTheDocument();
    expect(getMswSurvey()).not.toBeNull();
  });
});
