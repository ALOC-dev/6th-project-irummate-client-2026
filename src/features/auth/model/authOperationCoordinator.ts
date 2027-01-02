// 1학기 src/auth/authOperationCoordinator.js 이식(동작 그대로, 타입만 더함).
// 시작 시 상태 확인(bootstrap)과 카카오 로그인 완료(completeLogin)가 겹칠 때,
// 늦게 끝난 이전 작업의 결과가 새 로그인 결과를 덮어쓰지 못하게 한다.
// 앱에서는 카카오 로그인 중 앱 복귀 재조회가 끼어들 수 있어 더 중요하다.

export interface AuthOperationHandlers<TUser> {
  // 시작 시 상태 확인(bootstrap)은 1학기와 같이 사용자가 없어도(null) 결과를 그대로 넘긴다. 처리는 넘기는 쪽이 정한다.
  commitAuthenticated(user: TUser | null | undefined): void;
  commitTokenRefreshed(): void;
  commitUnauthenticated(): void;
  // 2학기 추가: 시작 시 상태 확인이 실패했을 때 오류를 보고 처리를 정한다(네트워크 끊김은 로그아웃하지 않음).
  // 넘기지 않으면 1학기와 같이 commitUnauthenticated를 부른다.
  commitBootstrapFailed?(error: unknown): void;
  // 2학기 추가: 앱 복귀 확인(revalidate)이 실패했을 때 처리를 정한다. 넘기지 않으면 아무것도 바꾸지 않는다.
  // 401·403은 통신 계층이 만료 이벤트로 먼저 로그아웃시키므로, 여기에는 그 밖의 실패가 온다.
  commitRevalidateFailed?(error: unknown): void;
  // 2학기 추가(ADR 0030): 무효가 된 로그인 시도에 성공 응답이 와서 재발급 쿠키가 섞였을 수 있을 때 서버 세션을 끊는다.
  // 넘기지 않으면 서버에 알리지 않는다. 실패해도 기기 쪽 정리(commitSessionRevoked)는 한다.
  revokeSession?(): Promise<void>;
  // 2학기 추가(ADR 0030): 위 정리 뒤 비로그인으로 둔다. 넘기지 않으면 commitUnauthenticated를 부른다.
  commitSessionRevoked?(): void;
  // 2학기 추가(ADR 0030): 늦게 온 응답의 접근 토큰이 지금 로그인한 사용자의 것인지. 그렇다면 쿠키가 바뀌어도 같은 계정이라 정리하지 않는다.
  // 넘기지 않으면 늘 false(항상 정리)다.
  isCurrentUserToken?(accessToken: string): boolean;
  // 2학기 추가(ADR 0030): 쿠키 정리 중에 시작한 로그인이 요청을 보내기 전에 기다리는 최대 시간(ms). 시험에서 줄여 쓴다.
  cleanupWaitMs?: number;
  loadCurrentUser(): Promise<TUser | null | undefined>;
  removeAccessToken(): void;
  setAccessToken(accessToken: string): void;
}

// 2학기 추가(ADR 0030): 재발급 쿠키를 받을 수 있는 요청(심사용·카카오·Apple 로그인, 가입) 하나.
// 요청을 보내기 전에 받는다. 새 시도를 받으면 이전 시도는 무효가 되고, 무효 시도의 응답은 세션·토큰을 바꾸지 못한다.
// 앱의 네이티브 HTTP는 요청을 취소하지 못하고, 응답이 도착하면 그 응답의 재발급 쿠키가 기기에 바로 저장된다.
// 그래서 무효 시도에 성공 응답이 오면 쿠키가 다른 계정의 것으로 바뀌었을 수 있다고 보고, 진행 중인 시도가 끝난 뒤 세션을 정리한다.
export interface LoginAttempt {
  // 더 나중에 시작한 시도나 요청 취소로 무효가 되지 않았으면 true.
  isCurrent(): boolean;
  // 로그인 성공 응답(재발급 쿠키를 심는 응답)을 받자마자 부른다. 유효하면 true.
  // 무효면 false이고 응답의 토큰은 쓰지 않는다. 쿠키가 이 응답의 것으로 바뀌었을 수 있어 정리 대상으로 남긴다.
  // accessToken을 넘기면 정리할 때 지금 사용자의 토큰인지 한 번 더 본다(같은 계정이면 정리하지 않음).
  accept(accessToken?: string): boolean;
  // 쿠키 정리(서버 로그아웃)가 진행 중이면 끝날 때까지 기다린다. 재발급 쿠키를 받는 요청을 보내기 직전에 부른다.
  // 정리 응답(쿠키 지움)이 새 로그인 응답(쿠키 심음)보다 늦게 도착해 새 로그인의 쿠키를 지우지 않게 한다.
  // 정리 요청도 제한 시간이 없어, 최대 LOGIN_CLEANUP_WAIT_MS까지만 기다린다.
  ready(): Promise<void>;
  // 요청 취소. 응답을 기다리지 않고 이 시도를 무효로 한다(네트워크 요청 자체는 취소하지 못한다).
  abandon(): void;
  // 성공·실패와 상관없이 끝나면 부른다(finally).
  finish(): void;
}

export const LOGIN_CLEANUP_WAIT_MS = 20_000;

export class StaleLoginError extends Error {
  constructor() {
    super('더 나중에 시작한 로그인이 있어 이 로그인 결과를 버렸습니다.');
    this.name = 'StaleLoginError';
  }
}

export interface AuthOperationCoordinator<TUser> {
  bootstrap(): Promise<TUser | null | undefined>;
  // 2학기 추가(ADR 0030): 로그인 요청을 보내기 전에 시도를 받는다.
  beginLogin(): LoginAttempt;
  // attempt가 무효면 세션·토큰을 바꾸지 않고 StaleLoginError를 던진다.
  completeLogin(accessToken: string, attempt?: LoginAttempt): Promise<TUser>;
  handleAuthExpired(): void;
  handleTokenRefreshed(): void;
  // 2학기 추가: 로그인된 상태에서 앱 복귀 때 사용자를 다시 확인한다. 세션이 유효하면 true.
  revalidate(): Promise<boolean>;
}

export function createAuthOperationCoordinator<TUser>({
  commitAuthenticated,
  commitTokenRefreshed,
  commitUnauthenticated,
  commitBootstrapFailed = () => commitUnauthenticated(),
  commitRevalidateFailed = () => {},
  revokeSession = () => Promise.resolve(),
  commitSessionRevoked = () => commitUnauthenticated(),
  isCurrentUserToken = () => false,
  cleanupWaitMs = LOGIN_CLEANUP_WAIT_MS,
  loadCurrentUser,
  removeAccessToken,
  setAccessToken,
}: AuthOperationHandlers<TUser>): AuthOperationCoordinator<TUser> {
  let bootstrapPromise: Promise<TUser | null | undefined> | null = null;
  let revalidatePromise: Promise<boolean> | null = null;
  let hasLoginStarted = false;
  let isLoginInProgress = false;
  let operationVersion = 0;
  // 로그인 시도(ADR 0030). 유효한 시도는 하나다.
  let currentAttempt: { finished: boolean } | null = null;
  // 무효 시도의 성공 응답이 온 뒤, 유효한 로그인 응답이 아직 쿠키를 덮어쓰지 않았으면 true.
  let cookieMixed = false;
  // 마지막으로 온 무효 응답의 접근 토큰. 쿠키는 마지막 응답의 것이라 이것 하나만 본다. 정리할 때 지운다.
  let mixedToken: string | null = null;
  // 진행 중인 쿠키 정리. 끝나면(기기 쪽 정리까지) 풀린다.
  let revoking: Promise<void> | null = null;
  let loginCommits = 0;

  function isCurrentBootstrap(version: number): boolean {
    return version === operationVersion && !hasLoginStarted;
  }

  function bootstrap(): Promise<TUser | null | undefined> {
    if (hasLoginStarted) return Promise.resolve(null);
    if (bootstrapPromise) return bootstrapPromise;

    const version = ++operationVersion;
    const operationPromise = (async () => {
      try {
        const user = await loadCurrentUser();
        if (isCurrentBootstrap(version)) commitAuthenticated(user);
        return user;
      } catch (error) {
        if (isCurrentBootstrap(version)) commitBootstrapFailed(error);
        throw error;
      }
    })();

    bootstrapPromise = operationPromise;

    const clearBootstrap = () => {
      if (bootstrapPromise === operationPromise) bootstrapPromise = null;
    };
    operationPromise.then(clearBootstrap, clearBootstrap);

    return operationPromise;
  }

  function beginLogin(): LoginAttempt {
    const record = { finished: false };
    currentAttempt = record;
    const isCurrent = () => currentAttempt === record;
    return {
      isCurrent,
      ready() {
        const pending = revoking;
        if (!pending) return Promise.resolve();
        return new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, cleanupWaitMs);
          void pending.then(() => {
            clearTimeout(timer);
            resolve();
          });
        });
      },
      accept(accessToken) {
        // 응답이 도착한 순서가 곧 쿠키가 저장된 순서다. 유효한 응답이 나중에 왔으면 쿠키는 그 계정의 것이다.
        cookieMixed = !isCurrent();
        mixedToken = cookieMixed ? (accessToken ?? null) : null;
        return !cookieMixed;
      },
      abandon() {
        if (isCurrent()) currentAttempt = null;
        settleMixedCookie();
      },
      finish() {
        record.finished = true;
        settleMixedCookie();
      },
    };
  }

  // 섞였을 수 있는 쿠키를 정리한다. 유효한 시도가 진행 중이면 기다린다(그 응답이 쿠키를 덮어쓸 수 있다).
  // 서버 세션을 끊고(쿠키의 세션을 끊고 쿠키를 지움) 비로그인으로 둔다. 다른 계정으로 바뀌는 대신 다시 로그인하게 한다.
  function settleMixedCookie(): void {
    if (!cookieMixed || revoking || isLoginInProgress) return;
    if (currentAttempt && !currentAttempt.finished) return;
    cookieMixed = false;
    const token = mixedToken;
    mixedToken = null;
    // 늦게 온 응답이 지금 사용자의 것이면(예: 요청 취소 뒤 같은 계정으로 다시 로그인) 쿠키도 같은 계정의 것이다.
    if (token !== null && isCurrentUserToken(token)) return;
    // 진행 중이던 시작 확인·복귀 확인이 늦게 끝나도 로그인 상태로 되돌리지 못하게 한다.
    operationVersion += 1;
    const commitsBefore = loginCommits;
    revoking = revokeSession()
      .catch(() => {})
      .finally(() => {
        revoking = null;
        // 정리하는 사이 새 로그인이 끝났으면 그 결과를 지우지 않는다.
        if (loginCommits === commitsBefore) {
          operationVersion += 1;
          commitSessionRevoked();
        }
        settleMixedCookie();
      });
  }

  async function completeLogin(accessToken: string, attempt?: LoginAttempt): Promise<TUser> {
    if (attempt && !attempt.isCurrent()) throw new StaleLoginError();
    // 시도 없이 부르면(이전 호출 방식) 지금 도착한 유효한 응답으로 본다.
    if (!attempt) {
      cookieMixed = false;
      mixedToken = null;
    }
    hasLoginStarted = true;
    isLoginInProgress = true;
    operationVersion += 1;

    const pendingBootstrap = bootstrapPromise;

    try {
      if (pendingBootstrap) {
        try {
          await pendingBootstrap;
        } catch {
          // 이전 상태 확인의 결과는 버린다. 끝나기만 기다린다.
        }
      }

      setAccessToken(accessToken);

      const user = await loadCurrentUser();
      if (user === null || user === undefined) throw new Error('로그인 후 현재 사용자를 불러오지 못했습니다.');

      commitAuthenticated(user);
      loginCommits += 1;
      return user;
    } catch (error) {
      removeAccessToken();
      commitUnauthenticated();
      throw error;
    } finally {
      isLoginInProgress = false;
      settleMixedCookie();
    }
  }

  function handleAuthExpired(): void {
    if (isLoginInProgress) return;
    operationVersion += 1;
    commitUnauthenticated();
  }

  function handleTokenRefreshed(): void {
    if (isLoginInProgress) return;
    commitTokenRefreshed();
  }

  // 시작 확인·로그인이 진행 중이면 그쪽 결과를 따르고 건너뛴다. 겹친 호출은 진행 중인 것 하나로 합친다.
  // 순번은 올리지 않는다. 확인 중에 로그아웃·만료·로그인이 일어나면 순번이 바뀌어 늦게 온 결과를 버린다.
  function revalidate(): Promise<boolean> {
    if (isLoginInProgress || bootstrapPromise) return Promise.resolve(false);
    if (revalidatePromise) return revalidatePromise;

    const version = operationVersion;
    const isCurrent = () => version === operationVersion && !isLoginInProgress;
    const operationPromise = (async () => {
      try {
        const user = await loadCurrentUser();
        if (!isCurrent()) return false;
        commitAuthenticated(user);
        return user !== null && user !== undefined;
      } catch (error) {
        if (isCurrent()) commitRevalidateFailed(error);
        return false;
      }
    })();

    revalidatePromise = operationPromise;
    void operationPromise.finally(() => {
      if (revalidatePromise === operationPromise) revalidatePromise = null;
    });
    return operationPromise;
  }

  return { beginLogin, bootstrap, completeLogin, handleAuthExpired, handleTokenRefreshed, revalidate };
}
