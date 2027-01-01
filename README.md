# 6th-project-irummate-client-2026

이룸매이트 2학기 클라이언트. 기숙사 룸메이트 매칭과 밥·취미·공동구매 메이트 모집 앱입니다.
작업 규칙은 [AGENTS.md](AGENTS.md), 기여 순서는 [CONTRIBUTING.md](CONTRIBUTING.md)에 있습니다.

## 시작하기

```bash
npm install
cp .env.example .env     # 값 채우기 (MSW로 개발하려면 VITE_ENABLE_MSW=true)
npm run dev
```

## 명령어

| 명령 | 내용 |
| --- | --- |
| `npm run dev` | 개발 서버 (앱 빌드 대상) |
| `npm run dev:admin-web` | 개발 서버 (관리자 웹 빌드 대상) |
| `npm run build` | 앱 빌드 → `dist/` (Capacitor `webDir`) |
| `npm run build:admin-web` | 관리자 웹 빌드 → `dist-admin-web/` (Vercel) |
| `npm run build:release` | 출시 앱 빌드 → `dist/`. `.env` 위에 `.env.release.local`(운영 값)을 덮어써서 빌드 |
| `npm run lint` | ESLint (계층 규칙 포함) |
| `npm run typecheck` | TypeScript 검사 |
| `npm test` | Vitest |
| `npm run test:e2e` | Playwright |
| `npm run gen:api` | 백엔드 OpenAPI에서 `src/shared/api/generated` 생성 (`OPENAPI_URL` 필요) |

### 출시 앱 빌드

- `npm run build`는 `.env`(개발·test 서버 값)로 빌드한다. Android debug 빌드와 짝을 맞춘다.
- `npm run build:release`는 `release` 모드로 빌드한다. Vite는 `.env`를 먼저 읽고 `.env.release.local`로 덮어쓴다. Android release 빌드와 짝을 맞춘다(앱 연결 도메인이 debug는 `test.irummate.com`, release는 `www.irummate.com`).
- **`.env.release.local`에 빠진 키는 `.env`의 값이 그대로 출시 앱에 들어간다.** `.env.example`의 `VITE_` 키를 빠짐없이 적고, 쓰지 않는 키도 빈 값으로 적는다.
- `release` 모드는 빌드 전에 아래를 검사하고, 하나라도 걸리면 빌드를 멈춘다(`releaseEnv.ts`). 오류에는 키 이름만 나오고 값은 나오지 않는다. 일반 빌드·관리자 웹 빌드·CI는 검사하지 않는다.
  - `.env.release.local`이 있음
  - `VITE_API_BASE_URL`·`VITE_KAKAO_CLIENT_ID`·`VITE_KAKAO_REDIRECT_URI`가 `.env.release.local`(또는 셸 환경 변수)에 빈 값이 아닌 값으로 직접 적혀 있음. `.env`에서 넘어온 값은 인정하지 않음
    - 따옴표 없는 값은 Vite처럼 첫 `#`부터 주석으로 본다. `KEY= # 채우기`는 빈 값이다. 값에 `#`이 들어가면 따옴표로 감싼다
    - 셸에 빈 값(`KEY=`)으로 넘기면 Vite는 파일 값 대신 빈 값을 쓰므로 막는다
  - 위 세 키가 `.env`·`.env.local`(test 값)과 같지 않음. `.env`를 복사해 출시용 파일을 만든 실수를 막는다
  - `VITE_API_BASE_URL`·`VITE_KAKAO_REDIRECT_URI`가 `https` 주소임
  - `VITE_ENABLE_MSW`가 `true`가 아님(가짜 서버로 출시하지 않게 함). `.env`에 `true`로 적어 두었다면 `.env.release.local`에 `VITE_ENABLE_MSW=false`를 적는다
- 빌드는 멈추지 않지만, `.env`에는 있는데 `.env.release.local`·셸에 없는 `VITE_` 키(예: `VITE_SOCKET_URL`)는 이름을 경고로 보여 준다. 그대로 두면 `.env`의 test 값이 들어간다
- 빌드한 뒤 `npx cap sync android`로 앱 프로젝트에 반영한다.
- **iOS는 아직 이 빌드로 출시할 수 없다.** `ios/App/App/App.entitlements`는 Debug·Release가 함께 쓰는 파일이고, 앱 연결 도메인이 `test.irummate.com`뿐이다. 운영 도메인 `www.irummate.com`의 `applinks`·`webcredentials`와 운영 도메인의 `apple-app-site-association`이 들어가기 전까지(ADR 0017 남은 일) 출시 빌드를 `npx cap sync ios`로 반영해도 카카오 로그인 복귀가 운영 주소로 동작하지 않는다.
- `.env.release.local`은 `.gitignore`의 `.env.*` 규칙으로 커밋되지 않는다.

### Android 출시 서명 (Google Play)

Play 앱 서명을 쓴다. 키가 두 개이고 역할이 다르다.

| 키 | 보관 | 역할 |
| --- | --- | --- |
| Play 앱 서명 키 | Google | 스토어에서 사용자에게 나가는 앱에 최종 서명한다. 우리가 직접 다루지 않는다 |
| 업로드 키 | 팀(저장소 밖) | 우리가 만든 AAB에 서명해 "팀이 올린 파일"임을 Play에 증명한다. Play는 이 서명을 확인한 뒤 앱 서명 키로 다시 서명한다 |

- 업로드 키를 잃어버리면 Play Console에서 업로드 키 재설정을 요청해야 한다. 처리될 때까지 새 버전을 올릴 수 없다.
- 인증서 지문(SHA-256)은 공개해도 되는 정보다. 개인 키 파일(`*.jks`·`*.keystore`), `keystore.properties`, 비밀번호는 절대 커밋하지 않는다(`android/.gitignore`가 막는다).

#### 최초 설정 (한 번만, 2027-01-02 완료)

Play Console 내부 테스트 트랙에 첫 AAB를 올려 Play 앱 서명과 업로드 키가 등록돼 있다. 아래는 기록용이며 다시 하지 않는다.

1. 업로드 키를 만든다. 비밀번호는 명령이 물어볼 때 입력한다(명령줄에 적지 않음). 키 파일은 저장소 밖에 둔다.
   ```powershell
   & "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore C:\Users\<사용자>\keys\irummate-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```
2. 첫 AAB를 Play Console에 올리고 Play 앱 서명(Google에서 생성한 키)을 등록한다.
3. Play Console의 Play 앱 서명 화면에서 **앱 서명 키**(기존 방식 인증서)와 **업로드 키**의 SHA-256 지문을 `assetLinks.ts`에 등록한다(아래 "도메인별 인증서 지문").
4. 키 파일과 비밀번호를 서로 다른 안전한 곳에 백업한다(예: 비밀번호는 비밀번호 관리자, 키 파일은 개인 클라우드 드라이브).

#### 이후 출시 빌드 (매번)

새 업로드 키를 만들지 않는다. 등록된 업로드 키로만 서명해야 Play가 받는다.

1. `android/keystore.properties`를 확인한다. 없으면 `android/keystore.properties.example`을 복사해 만든다. 경로는 `/`로 적고 UTF-8로 저장한다(한글 경로 가능). 설정이 맞는지는 아래로 확인한다(비밀번호는 출력되지 않음). release의 `Config: release`, `Alias: upload`가 나와야 한다.
   ```powershell
   cd android; .\gradlew :app:signingReport; cd ..
   ```
2. **AAB를 빌드하기 전에** `android/app/build.gradle`의 `versionCode`를 1 올린다. Play는 이미 올린 번호를 다시 받지 않는다. 필요하면 `versionName`도 바꾼다.
3. 출시 웹 빌드 → Capacitor 동기화 → AAB 빌드 순서로 진행한다.
   ```powershell
   npm run build:release; if ($?) { npx cap sync android }; if ($?) { cd android; .\gradlew bundleRelease; cd .. }
   ```
   결과: `android/app/build/outputs/bundle/release/app-release.aab`
4. AAB의 서명을 확인한다. `jar verified.`와 업로드 키의 서명자가 나와야 한다.
   ```powershell
   & "C:\Program Files\Android\Android Studio\jbr\bin\jarsigner.exe" -verify -verbose -certs android\app\build\outputs\bundle\release\app-release.aab
   ```
5. Play Console의 해당 트랙(내부 테스트·비공개 테스트·프로덕션)에 올린다.

- `keystore.properties`가 없으면 release 빌드는 서명 없이 만들어진다. CI와 키가 없는 PC의 빌드는 그대로 동작한다.

#### 도메인별 인증서 지문

Android 앱 연결 파일(`/.well-known/assetlinks.json`)은 빌드 모드별로 만들어진다(`docs/adr/0006-dev-production-domains.md` 결정 7). 지문은 저장소 루트의 `assetLinks.ts`에서만 관리하고, `public/`에는 두지 않는다.

| | 테스트 배포 (`test.irummate.com`) | 운영 배포 (`www.irummate.com`) |
| --- | --- | --- |
| 빌드 명령 | `npm run build` | `npm run build:admin-web` |
| 디버그 서명 | 믿음 | 믿지 않음 |
| Play 앱 서명 키 | 믿지 않음 | 믿음 (Play에서 설치한 앱) |
| 업로드 키 | 믿지 않음 | 믿음 (Play를 거치지 않고 직접 설치한 release APK) |

- `npm run build:release`(출시 앱)도 운영 구성을 쓴다.
- 지문을 바꾸거나 추가하면 `assetLinks.test.ts`의 기대값도 함께 확인한다.

## 배포용 포크

Vercel은 원본 저장소가 아니라 배포용 포크(`iaruok/irummate-client`)에 연결한다. 원본의 `test`·`main`에 push가 생기면 `.github/workflows/mirror-deploy-fork.yml`이 같은 커밋을 포크의 같은 이름 브랜치로 복사한다.

- 강제 push를 하지 않는다. 포크 브랜치에 원본에 없는 커밋이 있으면 복사가 실패하고 멈춘다. 포크에 직접 커밋하거나 "Sync fork"로 병합 커밋을 만들지 않는다.
- 원본 비밀값 `DEPLOY_FORK_MIRROR_TOKEN`에는 포크 저장소 하나에만 권한이 있는 fine-grained 토큰(Contents·Workflows 쓰기)을 넣는다. 워크플로 파일이 바뀐 커밋을 복사하려면 Workflows 쓰기가 필요하다. 만료되면 두 브랜치 모두 복사가 멈춘다.
- 포크 하나에 두 브랜치가 있으므로, Vercel 프로젝트마다 자기 브랜치만 빌드하게 Settings → Git → Ignored Build Step에 아래 명령을 넣는다(명령이 성공하면 빌드를 건너뛴다).
  - 테스트 프로젝트: `[ "$VERCEL_GIT_COMMIT_REF" != "test" ]`
  - 운영 프로젝트: `[ "$VERCEL_GIT_COMMIT_REF" != "main" ]`

## 테스트 배포 (`test.irummate.com`)

`test` 브랜치에 병합되면 자동으로 올라가는 확인용 배포다. 출시 앱과 같은 앱 빌드를 웹에 올려 사용자 화면과 관리자 화면을 모두 쓰고, test 서버에 연결한다. 운영 배포가 아니며 검색 노출은 막는다(`docs/adr/0006-dev-production-domains.md` 결정 6).

Vercel 프로젝트 설정:

- Framework Preset: `Vite`
- Root Directory: 저장소 루트
- Build Command: `npm run build`
- Output Directory: `dist`
- Production Branch: `test`
- 도메인: `test.irummate.com`을 Production에 연결("Redirect apex domain to www"는 끔)
- `/api` 프록시는 루트의 `middleware.ts`가 `API_PROXY_TARGET` 값으로 넘긴다(`docs/adr/0018-api-proxy-env.md`). `X-Robots-Tag`·CSP 헤더는 `vercel.json`이 정한다(아래 "보안 헤더").

환경 변수(Production 환경에 넣는다. 값을 바꾸면 다시 배포해야 반영된다):

| 키 | 값 | 비고 |
| --- | --- | --- |
| `API_PROXY_TARGET` | `https://test-api.irummate.com` | 필수. `/api` 요청을 넘길 서버. 비거나 틀리면 `/api`가 503을 돌려준다. 공개 주소라 민감 값(Sensitive)으로 두지 않는다 |
| `VITE_KAKAO_CLIENT_ID` | 카카오 REST API 키 | 필수. test 서버의 `KAKAO_CLIENT_ID`와 같은 값 |
| `VITE_KAKAO_REDIRECT_URI` | `https://test.irummate.com/oauth/kakao/callback` | 필수. test 서버의 `KAKAO_REDIRECT_URI`와 같은 값 |
| `VITE_SOCKET_URL` | `wss://test-api.irummate.com` | 채팅 실시간 연결용. Vercel 프록시는 소켓을 넘기지 못하므로 서버에 바로 붙는다. 경로 없이 적는다(`/ws/chat/websocket`은 코드가 붙임) |
| `VITE_API_BASE_URL` | 넣지 않음 | 비우면 같은 출처의 `/api`(Vercel 프록시)를 쓴다 |
| `VITE_ENABLE_MSW` | 넣지 않음 | 넣으면 가짜 서버로 동작한다 |

`VITE_API_PROXY_TARGET`·`OPENAPI_URL`은 개발 서버·`gen:api` 전용이라 넣지 않는다. 카카오 Client Secret은 서버에만 둔다(`VITE_` 변수는 빌드 결과에 그대로 들어간다).

## MSW 화면 검수 (Vercel Preview)

서버 없이 가짜 데이터로 화면을 볼 때는 별도 Vercel 프로젝트의 Preview 배포를 쓴다. 설정은 테스트 배포와 같고, Preview 환경 변수에 `VITE_ENABLE_MSW=true`만 둔다. `API_PROXY_TARGET`은 넣지 않아도 된다(화면의 API 요청은 브라우저의 MSW가 먼저 받는다).

MSW 시나리오는 주소의 쿼리로 고른다.

- 인증 완료: `?session=certified`
- 비로그인: `?session=anonymous`
- 가입 중: `?session=onboarding&stage=terms`
- 인증 건너뜀: `?session=uncertified`
- 인증 심사 중: `?session=pending`

## 운영 배포 (`www.irummate.com`)

`main` 브랜치(출시 PR로만 바뀜)를 올리는 운영 관리자 웹이다. 사용자 서비스는 앱으로만 내므로, 운영 웹에는 관리자 웹 빌드를 올린다(`docs/adr/0006-dev-production-domains.md` 결정 6). 테스트 배포와 Vercel 프로젝트를 나눈다(Vercel은 프로젝트당 Production 브랜치가 하나다).

Vercel 프로젝트 설정:

- Framework Preset: `Vite`
- Root Directory: 저장소 루트
- Build Command: `npm run build:admin-web`
- Output Directory: `dist-admin-web`
- Production Branch: `main`
- 도메인: `www.irummate.com`을 Production에 연결하고 "Redirect apex domain to www"를 켠다(`irummate.com` → `www`)

환경 변수(Production 환경에만 넣는다. 값을 바꾸면 다시 배포해야 반영된다):

| 키 | 값 | 비고 |
| --- | --- | --- |
| `API_PROXY_TARGET` | `https://api.irummate.com` | 필수. 운영 서버 |
| `VITE_KAKAO_CLIENT_ID` | 운영 카카오 앱 REST API 키 | 필수. 운영 서버의 `KAKAO_CLIENT_ID`와 같은 값 |
| `VITE_KAKAO_REDIRECT_URI` | `https://www.irummate.com/oauth/kakao/callback` | 필수. 운영 서버의 `KAKAO_REDIRECT_URI`와 같은 값 |
| `VITE_API_BASE_URL`, `VITE_ENABLE_MSW`, `VITE_SOCKET_URL` | 넣지 않음 | 관리자 웹은 같은 출처 `/api`를 쓰고 채팅을 쓰지 않는다 |

`X-Robots-Tag: noindex, nofollow`는 `www.irummate.com`을 포함한 모든 주소에 붙는다(검색 노출 막음). 운영 웹에는 관리자 화면만 있어 검색에 노출할 내용이 없다(`docs/adr/0006-dev-production-domains.md` 결정 6).

## 보안 헤더 (CSP)

`vercel.json`이 도메인에 따라 CSP 헤더를 나눠 붙인다(`docs/adr/0019-admin-web-csp.md`).

| 붙는 곳 | 헤더 | 동작 |
| --- | --- | --- |
| `www.irummate.com` | `Content-Security-Policy` | 명단에 없는 스크립트·연결·이미지를 막는다 |
| 그 밖의 주소(테스트 배포, `*.vercel.app`) | `Content-Security-Policy-Report-Only` | 막지 않고 위반만 브라우저 Console에 `[Report Only]`로 표시한다 |

- 두 명단은 S3 버킷 주소(test·운영)와 테스트 배포의 채팅 소켓(`wss://test-api.irummate.com`)만 다르다. `src/test/config/vercelCsp.test.ts`가 이 차이 말고는 같은지 검사한다.
- 새 외부 주소(이미지, API, 소켓 등)를 쓰게 되면 두 명단을 함께 고친다. 테스트 배포에서 위반 메시지가 없는지 확인한 뒤 운영에 낸다.
- 앱(Android·iOS)은 이 헤더를 받지 않는다(화면 파일이 앱 안에 있음).

## 구조

```text
src/
├── app/       # 앱 조립: 진입점, Provider, 라우터(paths·routes·guards), 레이아웃
├── pages/     # 라우트 1개 = 파일 1개, 조립만
├── features/  # 도메인 단위. 바깥에는 index.ts만 공개
├── shared/    # 도메인을 모르는 공통 계층 (api, platform, ui, styles, lib, config, assets)
└── test/      # 테스트 공통: setup, 렌더 도우미, MSW
```

의존 방향은 `app → pages → features → shared` 한 방향이며 ESLint가 검사합니다.
