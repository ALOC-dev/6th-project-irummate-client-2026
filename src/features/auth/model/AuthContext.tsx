import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { isAppError, refreshAccessToken } from '@shared/api';

import { fetchAuthStatus, fetchRequiredConsentsAgreed, logout } from '../api/authApi';
import { readAccessTokenSubject } from './accessTokenSubject';
import { createAuthOperationCoordinator, type LoginAttempt } from './authOperationCoordinator';
import { authEvents } from './authEvents';
import { readOnboardingProgress } from './onboardingProgress';
import { getOnboardingStage } from './onboardingStage';
import { sessionResetNotice } from './sessionResetNotice';
import { toSessionUser } from './sessionUser';
import { tokenStorage } from './tokenStorage';
import type { Session, SessionStartError, SessionUser } from './types';

export const AuthContext = createContext<Session | null>(null);

// 세션을 바꾸는 동작. 같은 feature의 훅(로그인·콜백·로그아웃·탈퇴)만 쓰고 index.ts로 공개하지 않는다.
export interface AuthActions {
  // 재발급 쿠키를 받을 수 있는 요청(로그인·가입)을 보내기 전에 시도를 받는다. 새 시도를 받으면 이전 시도는 무효다(ADR 0030).
  beginLogin(): LoginAttempt;
  // 로그인 응답으로 받은 접근 토큰을 넣고 사용자를 확인한다. 확인한 사용자를 돌려준다.
  // attempt가 무효면 아무것도 바꾸지 않고 StaleLoginError를 던진다.
  completeLogin(accessToken: string, attempt?: LoginAttempt): Promise<SessionUser>;
  // 이 기기의 로그인 정보(메모리 토큰, 이번 실행의 약관 동의)를 지우고 비로그인으로 둔다. 서버 요청은 하지 않는다.
  signOut(): void;
  // 앱 복귀 때 사용자를 다시 확인한다. 세션이 유효하면 true. 실패해도 연결 문제면 지금 상태를 그대로 둔다.
  revalidate(): Promise<boolean>;
}

export const AuthActionsContext = createContext<AuthActions | null>(null);

type SessionState = Pick<Session, 'status' | 'user' | 'startError'>;

const loading: SessionState = { status: 'loading', user: null };
const anonymous: SessionState = { status: 'anonymous', user: null };

// 서버 상태 → 판정 → 화면용 사용자. 판정 규칙은 onboardingStage 한 곳에만 있다.
async function loadSessionUser(): Promise<SessionUser | null> {
  // 앱을 다시 열면 메모리의 접근 토큰이 비어 있다. 기기에서 불러오는 단계 없이 재발급으로 채운다.
  // 로그인 완료 중에는 새 토큰이 이미 들어 있어 재발급하지 않는다.
  const hadToken = Boolean(tokenStorage.get());
  if (!hadToken) await refreshAccessToken();
  let status = await fetchAuthStatus();
  // 서버는 상태 확인에서 만료·폐기된 접근 토큰을 401로 막지 않고 200 + authenticated: false로 답한다(공개 경로라서).
  // 그래서 갖고 있던 토큰으로 비로그인 답을 받으면 토큰이 만료됐을 수 있다. 재발급해 한 번 더 묻는다.
  // 접근 토큰은 15분이라, 앱을 15분 넘게 두었다가 돌아오면(복귀 확인) 이 경우가 된다. 재발급이 401·403이면 통신 계층이 로그아웃시킨다.
  if (!status && hadToken) {
    await refreshAccessToken();
    status = await fetchAuthStatus();
  }
  if (!status) return null;
  // 약관 동의는 기본 정보를 내기 전에만 서버 동의 기록을 묻는다. 낸 뒤라면 서버가 이미 동의를 확인했다(ADR 0009).
  // 서버가 가입 단계를 주면 동의 여부가 그 안에 들어 있어 묻지 않는다.
  const skipConsentQuery = status.detailsCompleted || Boolean(status.serverStage);
  const user = skipConsentQuery ? status : { ...status, termsAgreed: await fetchRequiredConsentsAgreed() };
  return toSessionUser(user, getOnboardingStage(user, readOnboardingProgress(user.id)));
}

// 로그인 여부와 상관없는 실패(연결 끊김, 서버 오류, 요청 한도 초과)만 고른다. 이때는 로그아웃하지 않고 다시 시도를 기다린다.
// 429는 다시 로그인해도 같은 제한에 걸리므로 비로그인으로 보내지 않는다.
function startErrorOf(error: unknown): SessionStartError | null {
  if (!isAppError(error)) return 'server';
  if (error.kind === 'network') return 'network';
  if (error.kind === 'server' || error.status === 429) return 'server';
  return null;
}

export interface AuthProviderProps {
  children: ReactNode;
  // 로그인한 사용자가 바뀌기 직전(다른 계정으로 로그인, 비로그인으로 바뀜)에 한 번 부른다. 화면이 새 상태로 그려지기 전이다.
  // 앱은 여기서 이전 사용자의 쿼리 캐시를 비운다(AppProviders, ADR 0031). 같은 사용자의 재발급·복귀 확인, 연결 끊김에는 부르지 않는다.
  onUserSwitch?: () => void;
}

export function AuthProvider({ children, onUserSwitch }: AuthProviderProps) {
  const [state, setState] = useState<SessionState>(loading);
  // 마지막으로 로그인 상태였던 사용자 id. 사용자가 바뀌었는지 판단한다.
  const userIdRef = useRef<SessionUser['id'] | null>(null);
  const onUserSwitchRef = useRef(onUserSwitch);
  useEffect(() => {
    onUserSwitchRef.current = onUserSwitch;
  });

  // 렌더마다 새로 만들지 않도록 처음 한 번만 만든다(StrictMode의 이중 실행에서도 같은 것을 쓴다).
  const [coordinator] = useState(() => {
    // 상태를 바꾸기 전에 부른다. 새 사용자의 화면이 이전 사용자의 캐시로 한 번이라도 그려지지 않게 하기 위해서다.
    const switchUser = (nextUserId: SessionUser['id'] | null) => {
      const previous = userIdRef.current;
      userIdRef.current = nextUserId;
      if (previous !== null && previous !== nextUserId) onUserSwitchRef.current?.();
    };
    // 섞인 쿠키를 정리하기 시작할 때 로그인해 있던 사용자(ADR 0030).
    let revokedUserId: SessionUser['id'] | null = null;
    const becomeAnonymous = () => {
      switchUser(null);
      setState(anonymous);
    };

    return createAuthOperationCoordinator<SessionUser>({
      commitAuthenticated: (user) => {
        if (user) {
          switchUser(user.id);
          setState({ status: 'authenticated', user });
          return;
        }
        // 재발급은 됐는데 서버가 비로그인이라고 하면(탈퇴 직후 등) 토큰을 버린다.
        tokenStorage.clear();
        becomeAnonymous();
      },
      // 토큰만 바뀌었고 사용자는 그대로다.
      commitTokenRefreshed: () => {},
      // 비로그인으로 바꿀 때는 접근 토큰도 항상 비운다. 상태 확인이 401이 아닌 4xx(예: 403)로 실패해도 토큰이 남지 않는다.
      commitUnauthenticated: () => {
        tokenStorage.clear();
        becomeAnonymous();
      },
      commitBootstrapFailed: (error) => {
        const startError = startErrorOf(error);
        if (startError) {
          setState({ ...loading, startError });
          return;
        }
        becomeAnonymous();
      },
      // 복귀 확인은 지금 화면을 두고 하는 확인이라, 연결 끊김·서버 오류·429면 아무것도 바꾸지 않는다(스플래시도 띄우지 않음).
      // 그 밖의 실패는 시작 확인과 같이 비로그인으로 둔다. 401·403은 만료 이벤트가 먼저 처리한다.
      commitRevalidateFailed: (error) => {
        if (startErrorOf(error)) return;
        tokenStorage.clear();
        becomeAnonymous();
      },
      // 늦게 온 로그인 응답으로 재발급 쿠키가 섞였을 수 있다. 서버가 쿠키의 세션을 끊고 쿠키를 지운다(ADR 0030).
      revokeSession: () => {
        revokedUserId = userIdRef.current;
        return logout();
      },
      // 로그인 중이던 사용자였으면 로그인 화면이 이유를 안내한다. 정리 중에 만료로 먼저 비로그인이 됐어도 안내한다.
      commitSessionRevoked: () => {
        if (revokedUserId !== null || userIdRef.current !== null) sessionResetNotice.raise();
        revokedUserId = null;
        tokenStorage.clear();
        becomeAnonymous();
      },
      isCurrentUserToken: (accessToken) => userIdRef.current !== null && readAccessTokenSubject(accessToken) === userIdRef.current,
      loadCurrentUser: loadSessionUser,
      removeAccessToken: () => tokenStorage.clear(),
      setAccessToken: (accessToken) => tokenStorage.set(accessToken),
    });
  });

  const start = useCallback(() => {
    // 실패는 commitBootstrapFailed가 상태로 남긴다. 여기서는 처리하지 않은 거부만 막는다.
    coordinator.bootstrap().catch(() => {});
  }, [coordinator]);

  const retry = useCallback(() => {
    setState(loading);
    start();
  }, [start]);

  useEffect(() => {
    start();
    const unsubscribeExpired = authEvents.subscribe('expired', coordinator.handleAuthExpired);
    const unsubscribeRefreshed = authEvents.subscribe('tokenRefreshed', coordinator.handleTokenRefreshed);
    return () => {
      unsubscribeExpired();
      unsubscribeRefreshed();
    };
  }, [coordinator, start]);

  const session = useMemo<Session>(
    () => (state.startError ? { ...state, retry } : { status: state.status, user: state.user }),
    [state, retry],
  );
  const actions = useMemo<AuthActions>(
    () => ({
      beginLogin: () => coordinator.beginLogin(),
      completeLogin: (accessToken, attempt) => coordinator.completeLogin(accessToken, attempt),
      signOut: () => {
        tokenStorage.clear();
        // 진행 중이던 상태 확인이 늦게 끝나도 로그인 상태로 되돌리지 못하게 한다.
        coordinator.handleAuthExpired();
      },
      revalidate: () => coordinator.revalidate(),
    }),
    [coordinator],
  );

  return (
    <AuthActionsContext.Provider value={actions}>
      <AuthContext.Provider value={session}>{children}</AuthContext.Provider>
    </AuthActionsContext.Provider>
  );
}
