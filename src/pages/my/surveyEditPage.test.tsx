import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { SURVEY_COPY, SURVEY_STEPS } from '@features/roommate';
import { mswUserId } from '@test/msw/fixtures/session';
import { getMswSurvey, setMswHasSurvey, setMswMatchingPhase } from '@test/msw/handlers/roommateSurvey';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';

import SurveyEditPage from './SurveyEditPage';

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

function MatchStub() {
  const state = useLocation().state as { toast?: string } | null;
  return <p>매칭 탭: {state?.toast}</p>;
}

// 세션(사용자 번호)이 필요해 인증 Provider로 감싸고, 라우트는 설문과 매칭 탭 자리만 둔다.
function open(search = '') {
  const view = renderWithProviders({
    route: `${paths.survey}${search}`,
    routes: [
      { path: paths.survey, element: <SurveyEditPage /> },
      { path: paths.match, element: <MatchStub /> },
    ],
  });
  return { ...view, user: userEvent.setup() };
}

const next = () => screen.getByRole('button', { name: SURVEY_COPY.next });

beforeEach(() => {
  setSessionScenario({ session: 'certified' });
  setMswMatchingPhase('survey');
});

afterEach(() => {
  window.localStorage.clear();
});

describe('임시 저장', () => {
  it('고른 답은 화면을 나갔다 들어와도 남는다', async () => {
    setMswHasSurvey(false);
    const first = open();
    await first.user.click(await screen.findByRole('radio', { name: '12시~1시' }));
    first.unmount();

    open();
    expect(await screen.findByRole('radio', { name: '12시~1시' })).toHaveAttribute('aria-checked', 'true');
  });

  it('수정 중에는 임시 저장하지 않고, 이 기기에 남은 첫 제출 기록은 지운다', async () => {
    window.localStorage.setItem(DRAFT_KEY, FULL_DRAFT);
    const { user } = open();
    await user.click(await screen.findByRole('radio', { name: '새벽 1시 이후' }));
    // 낸 설문이 있으면 서버 답으로 시작하고(11시~12시), 바꾼 답은 임시 저장하지 않는다.
    expect(window.localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it('읽을 수 없는 기록은 버리고 처음부터', async () => {
    setMswHasSurvey(false);
    window.localStorage.setItem(DRAFT_KEY, '{broken');
    open();
    expect(await screen.findByRole('heading', { name: SURVEY_STEPS[0]!.question })).toBeInTheDocument();
    expect(next()).toBeDisabled();
  });

  it('첫 제출에 성공하면 지운다', async () => {
    setMswHasSurvey(false);
    window.localStorage.setItem(DRAFT_KEY, FULL_DRAFT);
    const { user } = open('?q=12');
    await user.click(await screen.findByRole('button', { name: SURVEY_COPY.submit }));
    await screen.findByText(`매칭 탭: ${SURVEY_COPY.submittedToast}`);
    expect(window.localStorage.getItem(DRAFT_KEY)).toBeNull();
  });
});

describe('첫 제출', () => {
  it('12쪽을 차례로 채워 제출하면 매칭 탭으로 가며 안내를 넘긴다', async () => {
    setMswHasSurvey(false);
    const { user, router } = open();

    for (const step of SURVEY_STEPS) {
      expect(await screen.findByRole('heading', { name: step.question })).toBeInTheDocument();
      if (step.kind === 'answer') {
        expect(next()).toBeDisabled();
        await user.click(screen.getByRole('radio', { name: step.options[0]!.label }));
      } else if (step.kind === 'smoking') {
        await user.click(screen.getByRole('radio', { name: '비흡연' }));
      } else if (step.kind === 'introduce') {
        await user.type(screen.getByRole('textbox', { name: step.question }), '조용한 편이에요');
      } else {
        await user.click(screen.getByRole('button', { name: '취침 시간대' }));
      }
      const isLast = step === SURVEY_STEPS[SURVEY_STEPS.length - 1];
      await user.click(screen.getByRole('button', { name: isLast ? SURVEY_COPY.submit : SURVEY_COPY.next }));
    }

    expect(await screen.findByText(`매칭 탭: ${SURVEY_COPY.submittedToast}`)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.match);
    expect(getMswSurvey()).toMatchObject({ smokingStatus: 0, introduce: '조용한 편이에요', visibleProfileFields: ['BEDTIME'] });
  });

  it('주소로 뒤쪽을 열어도 아직 채우지 않은 첫 쪽부터', async () => {
    setMswHasSurvey(false);
    open('?q=5');
    expect(await screen.findByRole('heading', { name: SURVEY_STEPS[0]!.question })).toBeInTheDocument();
  });

  it('뒤로 버튼은 이전 쪽으로 간다', async () => {
    setMswHasSurvey(false);
    const { user } = open();
    await user.click(await screen.findByRole('radio', { name: '10시 이전' }));
    await user.click(next());
    expect(await screen.findByRole('heading', { name: SURVEY_STEPS[1]!.question })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: SURVEY_COPY.back }));
    expect(await screen.findByRole('heading', { name: SURVEY_STEPS[0]!.question })).toBeInTheDocument();
    // 고른 답은 그대로 남아 있다.
    expect(screen.getByRole('radio', { name: '10시 이전' })).toHaveAttribute('aria-checked', 'true');
  });
});

describe('수정', () => {
  it('이전 답이 골라져 있고, 마지막 쪽에서 수정 완료', async () => {
    const { user } = open('?q=12');
    expect(await screen.findByText(SURVEY_COPY.editHint)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '취침 시간대' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: SURVEY_COPY.editDone }));
    expect(await screen.findByText(`매칭 탭: ${SURVEY_COPY.editedToast}`)).toBeInTheDocument();
  });

  it('첫 쪽에 이전 답(11시~12시)이 골라져 있다', async () => {
    open();
    expect(await screen.findByRole('radio', { name: '11시~12시' })).toHaveAttribute('aria-checked', 'true');
    expect(next()).toBeEnabled();
  });

  it('매칭이 시작된 뒤에는 서버 안내를 보인다', async () => {
    setMswMatchingPhase('matching');
    const { user } = open('?q=12');
    await user.click(await screen.findByRole('button', { name: SURVEY_COPY.editDone }));
    expect(await screen.findByRole('alert')).toHaveTextContent('매칭 시작일 전까지만 설문을 수정할 수 있습니다.');
  });

  it('중요 항목은 3개까지만 고른다', async () => {
    const { user } = open('?q=12');
    await user.click(await screen.findByRole('button', { name: '방 안 통화' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '잠꼬대' })).toBeDisabled());
  });
});
