# 0019. 관리자 웹에 CSP를 켠다: 테스트 배포는 Report-Only, 운영 www는 차단

- 날짜: 2026-12-28
- 단계: 6단계 (관리자) 준비, 운영 배포 분리
- 상태: 부분 검증 (2026-12-29, 테스트 배포. 관리자 화면 확인만 남음)
- 결정한 사람: iaruok
- 관련: 0006(개발용·운영용 도메인 분리, 결정 6의 `X-Robots-Tag`), 0018(`/api` 프록시)

## 배경

관리자는 신고된 글, 회원 정보, 인증 사진처럼 사용자가 넣은 내용을 화면에서 본다. 사용자가 숨긴 스크립트가 관리자 화면에서 실행되면 관리자 권한으로 모든 회원의 실명·학번·인증 사진에 접근할 수 있다(저장형 XSS).

- 첫 번째 방어선은 이미 있다: React가 사용자 입력을 글자로만 표시하고, `dangerouslySetInnerHTML`을 쓰지 않는다(AGENTS.md).
- CSP는 두 번째 방어선이다. 첫 번째에 구멍이 생겨도 명단에 없는 스크립트는 브라우저가 실행하지 않는다.
- 인증·토큰 규칙을 정할 때 관리자 웹에는 Vercel 헤더로 CSP를 켜기로 했고, 지금까지 코드에 CSP가 없었다.

명단을 너무 좁게 쓰면 정상 기능도 막힌다(예: S3 주소를 빠뜨리면 인증 사진이 안 보이고 업로드가 실패한다). 그래서 먼저 막지 않고 위반만 알리는 모드로 확인한다.

## 결정

1. **`vercel.json`의 `headers`에서 도메인 조건(`has`·`missing` host)으로 헤더를 나눈다.** 0006 결정 6에서 `X-Robots-Tag`를 운영 도메인에서 뺄 때 쓰던 방식이다(`X-Robots-Tag`는 같은 PR에서 모든 주소에 붙이도록 바뀜).

   | 붙는 곳 | 조건 | 헤더 |
   | --- | --- | --- |
   | 운영 (`www.irummate.com`) | `has` host | `Content-Security-Policy` (차단) |
   | 그 밖(테스트 배포, `*.vercel.app`) | `missing` host | `Content-Security-Policy-Report-Only` (위반만 Console에 표시) |

   - `www`를 연결하기 전까지는 차단 헤더가 어디에도 붙지 않는다. 그래서 두 헤더를 한 PR에 함께 넣는다.
   - 위반 보고를 모을 서버 주소(`report-to`)는 두지 않는다. 받을 곳이 없고, 확인은 테스트 배포의 Console로 한다.

2. **명단**

   | 지시어 | 값 | 이유 |
   | --- | --- | --- |
   | `default-src` | `'self'` | 기본은 같은 출처만 |
   | `script-src` | `'self'` | 빌드 결과에 인라인 스크립트가 없고 외부 스크립트를 쓰지 않음(`index.html` 확인) |
   | `style-src` | `'self'` | Tailwind는 CSS 파일. 우리 코드에 `<style>` 요소가 없음. React의 `style` 속성은 DOM API로 넣어 이 지시어에 걸리지 않음 |
   | `font-src` | `'self'` | Pretendard를 `/fonts/`에서 직접 제공 |
   | `img-src` | `'self'` `data:` `blob:` S3 버킷 `https://k.kakaocdn.net` | `data:`는 빌드가 작은 SVG(로그인 버튼)를 번들에 넣은 것, `blob:`은 인증 사진 미리보기(`URL.createObjectURL`), S3는 인증 사진, 카카오 CDN은 서버가 내려주는 카카오 프로필 사진 |
   | `connect-src` | `'self'` S3 버킷 (테스트 배포만 `wss://test-api.irummate.com`) | `/api`는 같은 출처. 인증 사진은 서버가 준 주소로 S3에 직접 PUT. 테스트 배포 웹은 채팅 소켓을 서버에 바로 붙음(0016) |
   | `object-src` | `'none'` | 플러그인 콘텐츠 막기 |
   | `base-uri`, `form-action` | `'self'` | `<base>`·폼 전송으로 다른 곳에 보내는 우회 막기 |
   | `frame-ancestors` | `'none'` | 다른 사이트가 관리자 웹을 iframe으로 감싸지 못하게(클릭재킹) |

   - S3 버킷: 테스트 배포는 `https://irummate-test-bucket.s3.ap-northeast-2.amazonaws.com`, 운영은 `https://irummate-prod-certifications.s3.ap-northeast-2.amazonaws.com`. 주소 형식은 서버가 만드는 사진 주소 형식(`https://{버킷}.s3.{리전}.amazonaws.com`)을 따른다. 모든 S3를 허용하는 넓은 값은 쓰지 않는다.
   - 카카오 로그인은 페이지 이동(`kauth.kakao.com`)이라 명단에 필요 없다.
   - Apple 로그인은 iOS 앱 전용이다. 플러그인의 웹 구현이 Apple 스크립트를 불러오는 코드가 빌드에 있지만 웹에서 불리지 않으므로 명단에 넣지 않는다(불리면 막히는 게 맞다).
   - `https://k.kakaocdn.net`은 코드로 추정한 값이다. 실제 프로필 사진 주소는 테스트 배포의 Report-Only로 확인한다.

3. **두 명단은 정해 둔 차이(S3 버킷, 테스트 배포의 채팅 소켓) 말고는 같게 유지한다.** `src/test/config/vercelCsp.test.ts`가 검사한다. 테스트 배포에서 위반이 없음을 확인한 명단이 그대로 운영에 가야 하기 때문이다.

## 결과

- 앱(Android·iOS)은 영향이 없다. 앱은 Vercel을 거치지 않고 화면 파일을 앱 안에 들고 있다. 앱의 CSP(화면 파일의 meta 태그)는 스토어 출시 전에 따로 정한다.
- 테스트 배포와 MSW 화면 검수 배포는 아무것도 막히지 않는다. MSW 워커(`/mockServiceWorker.js`)는 같은 출처라 허용된다.
- 새 외부 주소를 쓰게 되면 두 명단을 함께 고친다.
- `'unsafe-inline'`을 쓰지 않으므로, 앞으로 인라인 `<script>`·`<style>`을 넣는 라이브러리를 들이면 운영에서 막힌다. 들이기 전에 테스트 배포의 Console을 확인한다.

## 확인 (이 결정을 "검증됨"으로 바꾸는 조건)

1. 테스트 배포 응답 헤더에 `Content-Security-Policy-Report-Only`가 붙는다.
2. 테스트 배포에서 Console을 연 채로 지나도 `[Report Only]` 위반이 없다: 카카오 로그인, 가입 단계, 인증 사진 업로드(test 버킷 CORS 수정 뒤), 프로필 사진이 나오는 화면, 채팅, 관리자 화면, 로그아웃.
3. 위반이 나오면 두 명단을 함께 고친 뒤 다시 확인한다.
4. 운영 차단은 `www` 연결 뒤 응답 헤더에 `Content-Security-Policy`가 붙고 관리자 화면이 정상 동작하는지로 확인한다.

## 검증 결과 (2026-12-28~29, `test.irummate.com`, #123 병합 뒤)

| 확인 | 결과 |
| --- | --- |
| 응답 헤더(`/`, `/login`, `/.well-known/assetlinks.json`) | 세 곳 모두 `Content-Security-Policy-Report-Only`가 붙음. 값이 `vercel.json`의 테스트 배포 명단과 같음. `X-Robots-Tag: noindex, nofollow`도 붙음 |
| 카카오 로그인 | `[Report Only]` 위반 없음 |
| 가입 단계 | 위반 없음 |
| 홈 | 위반 없음 |
| 채팅방 열기 | 위반 없음 |
| MY 화면의 카카오 프로필 사진 | 사진이 실제로 표시되고 위반 없음. `https://k.kakaocdn.net`이 맞는 값임을 확인 |
| 인증 사진 업로드(웹) | 업로드 성공, 위반 없음(test 버킷 CORS 규칙 추가 뒤) |
| 로그아웃 | 위반 없음 |
| 관리자 화면 | 미확인. 지금은 관리자 첫 화면만 있어 6단계에서 관리자 화면을 만든 뒤 확인 |

- 확인한 화면에서는 명단을 고칠 필요가 없다.
- 관리자 화면을 확인하면 상태를 "검증됨"으로 바꾼다. 위반이 나오면 확인 3번대로 두 명단을 함께 고친다.
