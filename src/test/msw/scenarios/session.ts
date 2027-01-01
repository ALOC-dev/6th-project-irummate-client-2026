// 세션 시나리오 6종. 개발 서버 주소의 ?session=anonymous|onboarding|uncertified|pending|certified|admin으로 고른다.
// onboarding은 &stage=terms|intro|profile|certification|nickname으로 세부 단계를 고른다(기본 terms).
// nickname은 인증을 요청하고 닉네임을 아직 정하지 않은 사용자다. 인증을 건너뛴 닉네임 단계는
// certification 단계에서 건너뛰기를 누르면 된다(건너뜀은 기기 표시라 서버 값은 certification과 같다).
// uncertified는 인증을 건너뛰고 가입을 마친 사용자, pending은 인증 심사 중이다(매칭·매칭 채팅방의 안내 확인용).
// 아무것도 붙이지 않으면 certified라 uukdo는 평소 그대로 개발하면 된다. admin은 관리자 계정이다(관리자 화면 확인용).
// signup은 아직 가입하지 않은 신규 회원(비로그인)이다. 소셜 로그인하면 서버가 가입 필요(SIGNUP_REQUIRED)라고 답한다(ADR 0024).
// age는 만 14세 확인 기록이 없는 기존 회원(가입을 마친 인증 사용자, 서버 단계 AGE_CONFIRMATION)이다.
// 서버 값은 handlers/auth.ts가 만들고, 서버가 모르는 기기 표시(소개 완료, 인증 건너뜀)는 여기서 채운다.
import { certificationSkipProgress, introProgress } from '@features/auth';

import { mswUserId } from '../fixtures/session';

export type OnboardingStep = 'terms' | 'intro' | 'profile' | 'certification' | 'nickname';

export type SessionScenario =
  | { session: 'anonymous'; newMember?: true }
  | { session: 'onboarding'; stage: OnboardingStep }
  | { session: 'uncertified' }
  | { session: 'pending' }
  | { session: 'certified'; ageConfirmed?: false }
  | { session: 'admin' };

const STORAGE_KEY = 'msw.session';
const DEFAULT_SCENARIO: SessionScenario = { session: 'certified' };
const STEPS: readonly OnboardingStep[] = ['terms', 'intro', 'profile', 'certification', 'nickname'];

let current: SessionScenario | null = null;

function parse(session: string | null, stage: string | null): SessionScenario | null {
  if (
    session === 'anonymous' ||
    session === 'uncertified' ||
    session === 'pending' ||
    session === 'certified' ||
    session === 'admin'
  ) {
    return { session };
  }
  if (session === 'onboarding') return { session, stage: STEPS.find((s) => s === stage) ?? 'terms' };
  if (session === 'signup') return { session: 'anonymous', newMember: true };
  if (session === 'age') return { session: 'certified', ageConfirmed: false };
  return null;
}

function readStored(): SessionScenario | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as { session?: string; stage?: string; newMember?: boolean; ageConfirmed?: boolean };
    if (value.session === 'anonymous' && value.newMember) return parse('signup', null);
    if (value.session === 'certified' && value.ageConfirmed === false) return parse('age', null);
    return parse(value.session ?? null, value.stage ?? null);
  } catch {
    return null;
  }
}

// 주소에 시나리오가 있으면 기억해 두어 화면을 옮기거나 새로고침해도 유지한다(토큰이 아닌 개발용 값).
export function readScenarioFromUrl(search: string = window.location.search): SessionScenario {
  const params = new URLSearchParams(search);
  const fromUrl = parse(params.get('session'), params.get('stage'));
  if (fromUrl) setSessionScenario(fromUrl);
  return getSessionScenario();
}

export function getSessionScenario(): SessionScenario {
  return current ?? readStored() ?? DEFAULT_SCENARIO;
}

// 소개 다음 단계(profile·certification·nickname)와 인증 건너뜀·심사 중은 소개를 본 사용자다.
function applyDeviceProgress(scenario: SessionScenario | null): void {
  const signedUp = scenario?.session === 'pending' || scenario?.session === 'uncertified';
  const introDone =
    signedUp ||
    (scenario?.session === 'onboarding' && (scenario.stage === 'profile' || scenario.stage === 'nickname' || scenario.stage === 'certification'));
  if (introDone) introProgress.markCompleted(mswUserId);
  else introProgress.clear(mswUserId);
  if (scenario?.session === 'uncertified') certificationSkipProgress.markCompleted(mswUserId);
  else certificationSkipProgress.clear(mswUserId);
}

export function setSessionScenario(scenario: SessionScenario): void {
  current = scenario;
  applyDeviceProgress(scenario);
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(scenario));
  } catch {
    // 저장소를 쓸 수 없으면 이번 실행 동안만 기억한다.
  }
}

export function resetSessionScenario(): void {
  current = null;
  applyDeviceProgress(null);
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // 저장소를 쓸 수 없으면 지울 것도 없다.
  }
}
