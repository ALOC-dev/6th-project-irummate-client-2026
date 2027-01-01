import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { SURVEY_COPY, SURVEY_STEPS } from '@features/roommate';
import { FAQ_TRANSFER_CONSENT } from '@features/terms';
import { USER_INPUT_STORAGE_PREFIXES } from '@shared/config/deviceStorage';
import { getMswFaqConsent, getMswFaqDecisionId } from '@test/msw/handlers/chat';
import { fail } from '@test/msw/handlers/envelope';
import { getMswFeatureConsent, setMswFeatureConsent } from '@test/msw/handlers/featureConsents';
import { getMswSurvey, setMswHasSurvey, setMswMatchingPhase } from '@test/msw/handlers/roommateSurvey';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';
import { renderWithProviders } from '@test/renderWithProviders';

const slow = { timeout: 5000 };
const AGREE = { name: '동의하고 계속하기' };

function open(route: string) {
  setSessionScenario({ session: 'certified' });
  return { ...renderWithProviders({ route }), user: userEvent.setup() };
}

afterEach(() => window.localStorage.clear());

describe('설문 동의', () => {
  it('동의 전에는 설문을 열지 않고, 동의하면 이미 낸 설문을 수정으로 연다', async () => {
    setMswMatchingPhase('survey');
    setMswFeatureConsent('SURVEY_COLLECTION', 'WITHDRAWN');
    const { user } = open(paths.survey);

    const check = await screen.findByRole('checkbox', { name: /설문 필수 응답/ }, slow);
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.getByRole('button', AGREE)).toBeDisabled();
    await user.click(check);
    await user.click(screen.getByRole('button', AGREE));

    expect(await screen.findByRole('radio', { name: '11시~12시' }, slow)).toHaveAttribute('aria-checked', 'true');
  });

  it('자기소개에 동의하지 않으면 입력칸이 막히고, 자기소개 없이 저장된다', async () => {
    setMswMatchingPhase('survey');
    setMswFeatureConsent('SURVEY_INTRO_COLLECTION', 'WITHDRAWN');
    const introIndex = SURVEY_STEPS.findIndex((step) => step.kind === 'introduce');
    const { user } = open(`${paths.survey}?q=${introIndex + 1}`);

    expect(await screen.findByRole('textbox', {}, slow)).toBeDisabled();
    await user.click(screen.getByRole('button', { name: SURVEY_COPY.next }));
    await user.click(await screen.findByRole('button', { name: SURVEY_COPY.editDone }));

    await waitFor(() => expect(getMswSurvey()?.introduce).toBe(''));
  });

  it('자기소개에 동의하면 입력칸이 열린다', async () => {
    setMswMatchingPhase('survey');
    setMswFeatureConsent('SURVEY_INTRO_COLLECTION', 'WITHDRAWN');
    const introIndex = SURVEY_STEPS.findIndex((step) => step.kind === 'introduce');
    const { user } = open(`${paths.survey}?q=${introIndex + 1}`);

    await user.click(await screen.findByRole('checkbox', { name: /자기소개를/ }, slow));

    await waitFor(() => expect(screen.getByRole('textbox')).toBeEnabled());
    expect(getMswFeatureConsent('SURVEY_INTRO_COLLECTION').status).toBe('AGREED');
  });
});

describe('설문 저장이 동의 없음으로 막히면', () => {
  it('동의 상태를 다시 읽어 설문 대신 동의 화면을 연다', async () => {
    setMswMatchingPhase('survey');
    const { user } = open(`${paths.survey}?q=${SURVEY_STEPS.length}`);
    const done = await screen.findByRole('button', { name: SURVEY_COPY.editDone }, slow);
    setMswFeatureConsent('SURVEY_COLLECTION', 'WITHDRAWN');

    await user.click(done);

    expect(await screen.findByRole('checkbox', { name: /설문 필수 응답/ }, slow)).toBeInTheDocument();
  });
});

describe('추천 동의', () => {
  it('빠진 동의를 하나씩 받은 뒤 추천 목록을 연다', async () => {
    setMswFeatureConsent('CERTIFICATION_COLLECTION', 'WITHDRAWN');
    setMswFeatureConsent('MATCH_PROFILE_PROVISION', 'WITHDRAWN');
    const { user } = open(paths.match);

    await user.click(await screen.findByRole('checkbox', { name: /기숙사 인증 자료/ }, slow));
    await user.click(screen.getByRole('button', AGREE));
    const provision = await screen.findByRole('region', { name: '추천 프로필 및 설문 답변 제3자 제공 동의' });
    // 앞 동의의 체크가 다음 동의로 이어지지 않는다.
    expect(within(provision).getByRole('checkbox')).toHaveAttribute('aria-checked', 'false');
    await user.click(within(provision).getByRole('checkbox'));
    await user.click(within(provision).getByRole('button', AGREE));

    expect(await screen.findByRole('region', { name: '오늘의 추천' }, slow)).toBeInTheDocument();
  });

  it('그 사이 동의 상태가 바뀌었으면(409) 안내하고, 대신 동의하지 않는다', async () => {
    setMswFeatureConsent('MATCH_PROFILE_PROVISION', 'WITHDRAWN');
    server.use(http.put('*/api/privacy/consents/MATCH_PROFILE_PROVISION', () => fail(409, 'CONSENT_STATE_CHANGED', '')));
    const { user } = open(paths.match);

    await user.click(await screen.findByRole('checkbox', { name: /프로필과 설문 답변/ }, slow));
    await user.click(screen.getByRole('button', AGREE));

    expect(await screen.findByRole('alert')).toHaveTextContent('동의 상태가 바뀌었어요');
    expect(getMswFeatureConsent('MATCH_PROFILE_PROVISION').status).toBe('WITHDRAWN');
  });

  it('동의 상태를 읽지 못했으면 추천 오류 대신 동의 상태를 다시 읽게 한다', async () => {
    setMswFeatureConsent('MATCH_PROFILE_PROVISION', 'WITHDRAWN');
    let broken = true;
    server.use(http.get('*/api/privacy/consents/me', () => (broken ? fail(500, 'INTERNAL_SERVER_ERROR', '') : undefined)));
    const { user } = open(paths.match);

    expect(await screen.findByText('동의 상태를 불러오지 못했어요', {}, slow)).toBeInTheDocument();
    broken = false;
    await user.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByRole('checkbox', { name: /프로필과 설문 답변/ }, slow)).toBeInTheDocument();
  });
});

describe('이룸봇 국외이전 동의', () => {
  afterEach(() => server.events.removeAllListeners('request:start'));

  it('동의 → MY에서 철회 → 다음 질문은 보내지 않고 다시 묻기 → 재동의하면 그 질문을 보낸다', async () => {
    let asked = 0;
    const agreed: unknown[] = [];
    server.events.on('request:start', async ({ request }) => {
      if (request.url.endsWith('/api/chatbot/ask')) asked += 1;
      if (request.method !== 'PUT' || !request.url.endsWith('/consents/FAQ_OPENAI_TRANSFER')) return;
      const body = (await request.clone().json()) as { action: string };
      if (body.action === 'AGREE') agreed.push(body);
    });
    const { user, router } = open(paths.chatRoom('bot'));
    const ask = async (text: string) => user.type(await screen.findByLabelText('메시지', {}, slow), `${text}{Enter}`);
    const agreeInSheet = async () => {
      const sheet = await screen.findByRole('dialog', { name: FAQ_TRANSFER_CONSENT.doc.title }, slow);
      const submit = within(sheet).getByRole('button', { name: '동의하고 보내기' });
      expect(submit).toBeDisabled();
      await user.click(within(sheet).getByRole('checkbox'));
      await user.click(submit);
    };

    await ask('신청 마감 언제예요?');
    await agreeInSheet();
    await screen.findByText(/10월 6일 23:59까지예요. 매칭이/, {}, slow);
    expect(asked).toBe(1);

    await act(() => router.navigate(`${paths.my}?settings=privacy`));
    const toggle = await screen.findByRole('switch', { name: FAQ_TRANSFER_CONSENT.label }, slow);
    await user.click(toggle);
    await waitFor(() => expect(toggle).not.toBeInTheDocument(), slow);
    expect(getMswFaqConsent()).toBe(false);
    const withdrawnId = getMswFaqDecisionId();

    await act(() => router.navigate(paths.chatRoom('bot')));
    // 철회해도 지난 대화는 남는다(ADR 0028).
    expect(await screen.findByText('신청 마감 언제예요?', {}, slow)).toBeInTheDocument();
    await ask('신청 마감 다시 알려줘');
    await screen.findByRole('button', { name: '동의하고 보내기' }, slow);
    expect(asked).toBe(1);

    await agreeInSheet();
    await waitFor(() => expect(screen.getAllByText(/10월 6일 23:59까지예요. 매칭이/)).toHaveLength(2), slow);
    expect(screen.getByText('신청 마감 다시 알려줘')).toBeInTheDocument();
    expect(asked).toBe(2);
    expect(getMswFaqConsent()).toBe(true);
    // 첫 동의는 번호 없이, 재동의는 철회 기록의 번호로 보낸다. 버전은 서버 현재 버전이다.
    expect(agreed).toEqual([
      { action: 'AGREE', documentVersion: '1.0', expectedDecisionId: null },
      { action: 'AGREE', documentVersion: '1.0', expectedDecisionId: withdrawnId },
    ]);
  }, 20_000);
});

describe('동의 철회와 기기에 남은 설문', () => {
  // Object.keys 대신 length·key()로 돈다. Node 25에서 바꿔 끼운 메모리 저장소(src/test/setup.ts)는 Object.keys에 키가 보이지 않는다.
  const draftKeys = () =>
    Array.from({ length: window.localStorage.length }, (_, index) => window.localStorage.key(index)).filter(
      (key): key is string => key !== null && key.startsWith(USER_INPUT_STORAGE_PREFIXES.surveyDraft),
    );

  // 설문을 쓰다 만 상태를 만든 뒤 MY에서 철회한다.
  async function withdrawWithDraft(name: string) {
    setMswMatchingPhase('survey');
    setMswHasSurvey(false);
    const view = open(`${paths.survey}?q=1`);
    await view.user.click(await screen.findByRole('radio', { name: '11시~12시' }, slow));
    const key = draftKeys()[0]!;
    const stored = JSON.parse(window.localStorage.getItem(key)!) as { survey: object };
    window.localStorage.setItem(key, JSON.stringify({ survey: { ...stored.survey, introduce: '조용한 편이에요' } }));
    await act(() => view.router.navigate(`${paths.my}?settings=privacy`));
    const row = await screen.findByRole('group', { name }, slow);
    await view.user.click(within(row).getByRole('button', { name: '철회' }));
    await view.user.click(within(row).getByRole('button', { name: '철회하기' }));
    await waitFor(() => expect(row).not.toBeInTheDocument(), slow);
    return key;
  }

  it('설문 동의를 철회하면 쓰다 만 설문도 기기에서 지운다', async () => {
    await withdrawWithDraft('생활 성향 설문 수집·이용');
    expect(draftKeys()).toEqual([]);
  });

  it('자기소개 동의만 철회하면 쓰다 만 자기소개만 지우고 다른 답은 남긴다', async () => {
    const key = await withdrawWithDraft('자기소개 수집·이용');
    const stored = window.localStorage.getItem(key);
    expect(stored).not.toContain('조용한 편이에요');
    expect(stored).toContain('bedtime');
  });
});
