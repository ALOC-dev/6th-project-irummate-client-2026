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
  // 2학기 추가(ADR 0030): 무효가 된 로그인 시도가 서버에 만든 세션을 그 시도의 접근 토큰으로 끊는다(scope=token).
  // 응답을 기다리지 않는다. 재발급 쿠키는 건드리지 않는 요청이라 진행 중인 다른 로그인과 부딪히지 않는다.
  // ownsCookie면 그 세션이 기기 재발급 쿠키의 주인이다(끊지 못하면 다음 실행에서 정리한다). 넘기지 않으면 서버에 알리지 않는다.
  revokeTokenSession?(accessToken: string, ownsCookie: boolean): void;
  // 2학기 추가(ADR 0030): 재발급 쿠키가 다른 계정의 세션으로 바뀌어 지금 로그인을 이어 갈 수 없다. 비로그인으로 둔다.
  // 넘기지 않으면 commitUnauthenticated를 부른다.
  commitSessionRevoked?(): void;
  // 2학기 추가(ADR 0030): 유효한 로그인 응답이 재발급 쿠키를 새로 심었다. 이전 쿠키를 정리할 필요가 없어졌다.
  commitCookieReplaced?(): void;
  // 2학기 추가(ADR 0030): 늦게 온 응답의 접근 토큰이 지금 로그인한 사용자의 것인지. 그렇다면 쿠키가 바뀌어도 같은 계정이라 정리하지 않는다.
  // 넘기지 않으면 늘 false(항상 정리)다.
  isCurrentUserToken?(accessToken: string): boolean;
  // 2학기 추가(ADR 0030): 지금 메모리의 접근 토큰. 무효가 된 로그인이 자기가 넣은 토큰만 지우는 데 쓴다.
  // 넘기지 않으면 늘 지운다(이전 동작).
  getAccessToken?(): string | null;
  loadCurrentUser(): Promise<TUser | null | undefined>;
  removeAccessToken(): void;
  setAccessToken(accessToken: string): void;
}

// 2학기 추가(ADR 0030): 재발급 쿠키를 받을 수 있는 요청(심사용·카카오·Apple 로그인, 가입) 하나.
// 요청을 보내기 전에 받는다. 새 시도를 받으면 이전 시도는 무효가 되고, 무효 시도의 응답은 세션·토큰을 바꾸지 못한다.
// 앱의 네이티브 HTTP는 요청을 취소하지 못하고, 응답이 도착하면 그 응답의 재발급 쿠키가 기기에 바로 저장된다.
// 그래서 로그인 성공 응답이 도착한 순서를 기록해 두고, 진행 중인 시도가 모두 끝난 뒤 무효 시도가 만든 세션을 정리한다.
export interface LoginAttempt {
  // 더 나중에 시작한 시도나 요청 취소로 무효가 되지 않았으면 true.
  isCurrent(): boolean;
  // 로그인 성공 응답(재발급 쿠키를 심는 응답)을 받자마자 그 응답의 접근 토큰과 함께 부른다. 유효하면 true.
  // 무효면 false이고 응답의 토큰은 쓰지 않는다. 그 토큰의 세션은 정리 대상으로 남긴다.
  accept(accessToken: string): boolean;
  // 요청 취소. 응답을 기다리지 않고 이 시도를 무효로 한다(네트워크 요청 자체는 취소하지 못한다).
  abandon(): void;
  // 성공·실패와 상관없이 끝나면 부른다(finally).
  finish(): void;
}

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
  // attempt가 무효면(사용자 확인 중에 무효가 돼도) 세션을 바꾸지 않고 StaleLoginError를 던진다.
  completeLogin(accessToken: string, attempt?: LoginAttempt): Promise<TUser>;
  handleAuthExpired(): void;
  handleTokenRefreshed(): void;
  // 2학기 추가(ADR 0030): 재발급으로 지금 사용자가 아닌 계정의 토큰이 왔다(통신 계층은 그 토큰을 쓰지 않았다).
  // 쿠키가 다른 계정의 세션이라 비로그인으로 두고 그 세션을 끊는다.
  handleRefreshedTokenMismatch(accessToken: string): void;
  // 2학기 추가: 로그인된 상태에서 앱 복귀 때 사용자를 다시 확인한다. 세션이 유효하면 true.
  revalidate(): Promise<boolean>;
}

interface AttemptRecord {
  finished: boolean;
}

// 로그인 성공 응답 하나. 마지막으로 도착한 응답의 세션이 기기 재발급 쿠키의 주인이다.
interface Arrival {
  record: AttemptRecord;
  accessToken: string;
}

export function createAuthOperationCoordinator<TUser>({
  commitAuthenticated,
  commitTokenRefreshed,
  commitUnauthenticated,
  commitBootstrapFailed = () => commitUnauthenticated(),
  commitRevalidateFailed = () => {},
  revokeTokenSession = () => {},
  commitSessionRevoked = () => commitUnauthenticated(),
  commitCookieReplaced = () => {},
  isCurrentUserToken = () => false,
  getAccessToken,
  loadCurrentUser,
  removeAccessToken,
  setAccessToken,
}: AuthOperationHandlers<TUser>): AuthOperationCoordinator<TUser> {
  let bootstrapPromise: Promise<TUser | null | undefined> | null = null;
  let revalidatePromise: Promise<boolean> | null = null;
  let hasLoginStarted = false;
  // 진행 중인 로그인 완료 수. 무효가 된 로그인이 끝나도 나중 로그인의 진행 중 상태를 끄지 않는다(ADR 0030).
  let loginsInProgress = 0;
  let operationVersion = 0;
  // 로그인 시도(ADR 0030). 유효한 시도는 하나다. 끝난 뒤에도 다음 시도를 받을 때까지 남는다.
  let currentAttempt: AttemptRecord | null = null;
  // 아직 정리하지 않은 로그인 성공 응답(도착 순서).
  let arrivals: Arrival[] = [];

  function isLoginInProgress(): boolean {
    return loginsInProgress > 0;
  }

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
    const record: AttemptRecord = { finished: false };
    currentAttempt = record;
    const isCurrent = () => currentAttempt === record;
    return {
      isCurrent,
      accept(accessToken) {
        // 응답이 도착한 순서가 곧 쿠키가 저장된 순서다.
        arrivals.push({ record, accessToken });
        const current = isCurrent();
        if (current) commitCookieReplaced();
        return current;
      },
      abandon() {
        if (isCurrent()) currentAttempt = null;
        settleArrivals();
      },
      finish() {
        record.finished = true;
        settleArrivals();
      },
    };
  }

  // 무효 시도가 만든 세션을 정리한다. 로그인이 진행 중이면 기다린다(그 응답이 쿠키를 덮어쓰거나 결과가 무효로 바뀔 수 있다).
  // - 무효 시도의 세션은 모두 그 접근 토큰으로 끊는다(쿠키는 건드리지 않음).
  // - 마지막 응답(쿠키의 주인)이 무효 시도였고 다른 계정이면, 지금 로그인은 재발급을 이어 갈 수 없다. 서버 응답을 기다리지 않고 바로 비로그인으로 둔다.
  // - 같은 계정이면(예: 요청 취소 뒤 같은 계정으로 다시 로그인) 쿠키의 세션이 지금 사용자의 것이라 그대로 둔다.
  function settleArrivals(): void {
    if (isLoginInProgress()) return;
    if (currentAttempt && !currentAttempt.finished) return;
    if (arrivals.length === 0) return;
    const settled = arrivals;
    arrivals = [];
    const owner = settled[settled.length - 1];
    for (const arrival of settled) {
      if (arrival.record === currentAttempt) continue;
      const ownsCookie = arrival === owner;
      if (ownsCookie && isCurrentUserToken(arrival.accessToken)) continue;
      if (ownsCookie) {
        // 진행 중이던 시작 확인·복귀 확인이 늦게 끝나도 로그인 상태로 되돌리지 못하게 한다.
        operationVersion += 1;
        commitSessionRevoked();
      }
      revokeTokenSession(arrival.accessToken, ownsCookie);
    }
  }

  async function completeLogin(accessToken: string, attempt?: LoginAttempt): Promise<TUser> {
    if (attempt && !attempt.isCurrent()) throw new StaleLoginError();
    // 시도 없이 부르면(이전 호출 방식) 지금 도착한 유효한 응답으로 본다.
    if (!attempt) arrivals = [];
    const isStale = () => attempt !== undefined && !attempt.isCurrent();
    hasLoginStarted = true;
    loginsInProgress += 1;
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
      if (isStale()) throw new StaleLoginError();

      setAccessToken(accessToken);

      const user = await loadCurrentUser();
      // 사용자를 확인하는 사이 요청을 취소했거나 다른 로그인을 시작했으면 결과를 쓰지 않는다.
      if (isStale()) throw new StaleLoginError();
      if (user === null || user === undefined) throw new Error('로그인 후 현재 사용자를 불러오지 못했습니다.');

      commitAuthenticated(user);
      return user;
    } catch (error) {
      if (error instanceof StaleLoginError || isStale()) {
        // 세션은 건드리지 않는다. 이 시도가 넣은 토큰이 그대로 남아 있을 때만 지운다(나중 로그인의 토큰은 둔다).
        if (!getAccessToken || getAccessToken() === accessToken) removeAccessToken();
        throw error instanceof StaleLoginError ? error : new StaleLoginError();
      }
      removeAccessToken();
      commitUnauthenticated();
      throw error;
    } finally {
      loginsInProgress -= 1;
      settleArrivals();
    }
  }

  function handleAuthExpired(): void {
    if (isLoginInProgress()) return;
    operationVersion += 1;
    commitUnauthenticated();
  }

  function handleTokenRefreshed(): void {
    if (isLoginInProgress()) return;
    commitTokenRefreshed();
  }

  function handleRefreshedTokenMismatch(accessToken: string): void {
    // 로그인 중이면 그 토큰은 진행 중인 로그인의 세션일 수 있다. 로그인 결과(실패)가 처리한다.
    if (isLoginInProgress()) return;
    operationVersion += 1;
    commitSessionRevoked();
    revokeTokenSession(accessToken, true);
  }

  // 시작 확인·로그인이 진행 중이면 그쪽 결과를 따르고 건너뛴다. 겹친 호출은 진행 중인 것 하나로 합친다.
  // 순번은 올리지 않는다. 확인 중에 로그아웃·만료·로그인이 일어나면 순번이 바뀌어 늦게 온 결과를 버린다.
  function revalidate(): Promise<boolean> {
    if (isLoginInProgress() || bootstrapPromise) return Promise.resolve(false);
    if (revalidatePromise) return revalidatePromise;

    const version = operationVersion;
    const isCurrent = () => version === operationVersion && !isLoginInProgress();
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

  return {
    beginLogin,
    bootstrap,
    completeLogin,
    handleAuthExpired,
    handleTokenRefreshed,
    handleRefreshedTokenMismatch,
    revalidate,
  };
}
