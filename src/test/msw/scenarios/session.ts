// 세션 시나리오 5종. 개발 서버 주소의 ?session=anonymous|onboarding|uncertified|pending|certified로 고른다.
// onboarding은 &stage=terms|intro|profile|nickname|certification으로 세부 단계를 고른다(기본 terms).
// uncertified는 인증을 건너뛴 사용자, pending은 인증 심사 중이다(매칭·매칭 채팅방의 안내 확인용).
// 아무것도 붙이지 않으면 certified라 uukdo는 평소 그대로 개발하면 된다. 관리자(admin)는 나중에 더한다.
// 서버 값은 handlers/auth.ts가 만들고, 서버가 모르는 기기 표시(소개·닉네임 완료, 인증 건너뜀)는 여기서 채운다.
import { certificationSkipProgress, introProgress, nicknameProgress } from '@features/auth';

import { mswUserId } from '../fixtures/session';

export type OnboardingStep = 'terms' | 'intro' | 'profile' | 'nickname' | 'certification';

export type SessionScenario =
  | { session: 'anonymous' }
  | { session: 'onboarding'; stage: OnboardingStep }
  | { session: 'uncertified' }
  | { session: 'pending' }
  | { session: 'certified' };

const STORAGE_KEY = 'msw.session';
const DEFAULT_SCENARIO: SessionScenario = { session: 'certified' };
const STEPS: readonly OnboardingStep[] = ['terms', 'intro', 'profile', 'nickname', 'certification'];

let current: SessionScenario | null = null;

function parse(session: string | null, stage: string | null): SessionScenario | null {
  if (session === 'anonymous' || session === 'uncertified' || session === 'pending' || session === 'certified') return { session };
  if (session === 'onboarding') return { session, stage: STEPS.find((s) => s === stage) ?? 'terms' };
  return null;
}

function readStored(): SessionScenario | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as { session?: string; stage?: string };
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

// 소개 다음 단계(profile·nickname·certification)와 인증 건너뜀·심사 중은 소개를 본 사용자다.
function applyDeviceProgress(scenario: SessionScenario | null): void {
  const signedUp = scenario?.session === 'pending' || scenario?.session === 'uncertified';
  const introDone =
    signedUp ||
    (scenario?.session === 'onboarding' && (scenario.stage === 'profile' || scenario.stage === 'nickname' || scenario.stage === 'certification'));
  if (introDone) introProgress.markCompleted(mswUserId);
  else introProgress.clear(mswUserId);
  // 닉네임 다음 단계(certification)와 인증 건너뜀·심사 중은 이 기기에서 닉네임 화면을 끝낸 사용자다.
  const nicknameDone =
    signedUp || (scenario?.session === 'onboarding' && scenario.stage === 'certification');
  if (nicknameDone) nicknameProgress.markCompleted(mswUserId);
  else nicknameProgress.clear(mswUserId);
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
