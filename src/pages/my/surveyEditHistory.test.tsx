import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { SURVEY_COPY, SURVEY_STEPS } from '@features/roommate';
import { mswUserId } from '@test/msw/fixtures/session';
import { setMswHasSurvey, setMswMatchingPhase } from '@test/msw/handlers/roommateSurvey';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';

import SurveyEditPage from './SurveyEditPage';

// 설문 화면의 주소 기록: 쪽 번호(?q=), 뒤로가기·닫기·완료 뒤 어디로 가는지.
const DRAFT_KEY = `irummate.surveyDraft.${mswUserId}`;
// 12쪽을 모두 채운 첫 제출 임시 저장(서버 설문 모양)
const FULL_DRAFT = JSON.stringify({
  survey: {
    smokingStatus: 0,
    introduce: '안녕하세요',
    answers: {
      bedtime: 1,
      snoring: 1,
      sleepTalking: 1,
      organizingStyle: 1,
      showerFrequency: 1,
      eatingInRoom: 1,
      temperaturePreference: 1,
      speakerStyle: 1,
      callInRoom: 1,
    },
    visibleProfileFields: ['BEDTIME'],
  },
});

const routes = [
  { path: paths.survey, element: <SurveyEditPage /> },
  { path: paths.match, element: <p>매칭 탭</p> },
  { path: paths.my, element: <p>MY 화면</p> },
];
function open(search: string) {
  const view = renderWithProviders({ route: `${paths.survey}${search}`, routes });
  return { ...view, user: userEvent.setup() };
}

const next = () => screen.getByRole('button', { name: SURVEY_COPY.next });

beforeEach(() => {
  setSessionScenario({ session: 'certified' });
  setMswMatchingPhase('survey');
  setMswHasSurvey(false);
});

afterEach(() => {
  window.localStorage.clear();
});

describe('주소 기록(뒤로가기·닫기)', () => {
  it('주소로 뒤쪽을 열면 당겨진 쪽으로 주소도 바뀌어, 다음 → 뒤로가기가 어긋나지 않는다', async () => {
    const { user, router } = open('?q=7');
    expect(await screen.findByRole('heading', { name: SURVEY_STEPS[0]!.question })).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.search).toBe('?q=1'));

    await user.click(screen.getByRole('radio', { name: '10시 이전' }));
    await user.click(next());
    expect(router.state.location.search).toBe('?q=2');
    await user.click(screen.getByRole('button', { name: SURVEY_COPY.back }));
    expect(router.state.location.search).toBe('?q=1');
    expect(await screen.findByRole('heading', { name: SURVEY_STEPS[0]!.question })).toBeInTheDocument();
  });

  it('주소로 바로 열었으면 닫기는 매칭 탭으로 간다', async () => {
    const { user, router } = open('?q=7');
    await user.click((await screen.findAllByRole('button', { name: SURVEY_COPY.close }))[0]!);
    expect(router.state.location.pathname).toBe(paths.match);
  });

  // 매칭 탭에서 열고 쪽 기록을 쌓은 상태를 만든다(memory 라우터의 첫 기록은 key가 'default'라 앞 화면이 없는 것으로 본다).
  async function openFromMatch(pages = 3) {
    window.localStorage.setItem(DRAFT_KEY, FULL_DRAFT);
    const view = renderWithProviders({ route: paths.match, routes });
    const user = userEvent.setup();
    await act(async () => {
      await view.router.navigate(paths.survey, { state: { from: 'match' } });
    });
    for (let page = 1; page < pages; page += 1) {
      await user.click(await screen.findByRole('button', { name: SURVEY_COPY.next }));
    }
    return { ...view, user };
  }

  it('매칭 탭에서 열고 여러 쪽을 쌓았어도 닫으면 매칭 탭으로 돌아간다(앞 쪽 기록 수에 맞춤)', async () => {
    const { user, router } = await openFromMatch(4);
    expect(router.state.location.search).toBe('?q=4');
    await user.click(screen.getAllByRole('button', { name: SURVEY_COPY.close })[0]!);
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.match));
    expect(router.state.historyAction).toBe('POP');
  });

  it('매칭 탭에서 열고 제출하면 쌓은 기록을 건너뛰어 매칭 탭으로 돌아가고, 안내는 한 번 읽는 값으로 넘어간다', async () => {
    const { user, router } = await openFromMatch(12);
    await user.click(await screen.findByRole('button', { name: SURVEY_COPY.submit }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.match));
    // 기록 뒤로 가기라 설문 쪽 기록이 앞에 남지 않는다.
    expect(router.state.historyAction).toBe('POP');
    expect(window.sessionStorage.getItem('irummate.oneTimeToast')).toBe(SURVEY_COPY.submittedToast);
  });

  it('MY에서 열고 제출하면 MY로 돌아가고, 안내는 한 번 읽는 값으로 넘어간다', async () => {
    window.localStorage.setItem(DRAFT_KEY, FULL_DRAFT);
    const view = renderWithProviders({ route: paths.my, routes });
    const user = userEvent.setup();
    await act(async () => {
      await view.router.navigate(paths.survey, { state: { from: 'my' } });
    });
    for (let page = 1; page < 12; page += 1) {
      await user.click(await screen.findByRole('button', { name: SURVEY_COPY.next }));
    }
    await user.click(await screen.findByRole('button', { name: SURVEY_COPY.submit }));
    await waitFor(() => expect(view.router.state.location.pathname).toBe(paths.my));
    expect(view.router.state.historyAction).toBe('POP');
    expect(window.sessionStorage.getItem('irummate.oneTimeToast')).toBe(SURVEY_COPY.submittedToast);
  });
});

