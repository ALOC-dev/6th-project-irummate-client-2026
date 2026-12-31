// Vercel 라우팅 미들웨어: /api 요청을 프로젝트 환경변수 API_PROXY_TARGET의 서버로 넘긴다.
// 테스트·운영 Vercel 프로젝트가 같은 vercel.json을 읽으므로, 목적지는 파일이 아니라 프로젝트 환경변수로 정한다.
// 이 파일은 목적지 주소만 계산한다. 본문·쿠키를 포함한 실제 전달은 Vercel 프록시가 한다.
// 앱 빌드(Vite)와 로컬 개발 서버는 이 파일을 읽지 않는다. 로컬은 vite.config.ts의 개발 서버 프록시를 쓴다.
// 결정 기록: docs/adr/0018-api-proxy-env.md
// rewrite는 미들웨어 전용 경로에서 가져온다. 패키지 첫 경로는 DB 연결·OIDC 등 쓰지 않는 코드까지 묶는다.
import { rewrite } from '@vercel/functions/middleware';

export const config = { matcher: '/api/:path*' };

// 목적지 서버의 출처(예: https://test-api.irummate.com). http·https이고 경로·쿼리가 없는 주소만 받는다.
// 그 밖의 값이면 null을 돌려 요청을 넘기지 않게 한다.
export function readProxyOrigin(value: string | undefined): string | null {
  const text = (value ?? '').trim();
  if (!text) return null;

  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.pathname !== '/' || url.search || url.hash || url.username || url.password) return null;
  return url.origin;
}

// 요청의 경로와 쿼리를 그대로 옮긴 목적지 주소. 출처는 바꾸지 않고 경로·쿼리만 덮어써,
// 경로가 어떤 모양이어도 다른 서버로 바뀌지 않게 한다.
export function buildProxyUrl(origin: string, requestUrl: string): URL {
  const { pathname, search } = new URL(requestUrl);
  const destination = new URL(origin);
  destination.pathname = pathname;
  destination.search = search;
  return destination;
}

export default function middleware(request: Request): Response {
  const origin = readProxyOrigin(process.env.API_PROXY_TARGET);
  // 설정이 없거나 틀리면 넘기지 않는다. 503은 클라이언트가 로그아웃하지 않는 상태 코드다(로그아웃은 401·403일 때만).
  // 응답에 설정값을 담지 않는다.
  if (!origin) {
    return Response.json({ message: 'API proxy is not configured' }, { status: 503 });
  }
  return rewrite(buildProxyUrl(origin, request.url));
}
