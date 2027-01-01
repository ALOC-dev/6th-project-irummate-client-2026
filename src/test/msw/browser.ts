import { setupWorker } from 'msw/browser';

import { handlers } from './handlers';
import { readScenarioFromUrl } from './scenarios/session';

// 브라우저용 가짜 서버. VITE_ENABLE_MSW=true인 개발 빌드에서만 main.tsx가 동적 import로 부른다.
export async function startMockWorker(): Promise<void> {
  readScenarioFromUrl();
  const worker = setupWorker(...handlers);
  // 문자 앱을 여는 sms: 링크(전화번호 인증)를 누르면 브라우저가 beforeunload를 보내지만 페이지는 그대로 남는다.
  // MSW는 beforeunload에서 가짜 서버를 꺼서, 그 뒤 요청이 실제 서버로 나가 로그아웃된다.
  // 그래서 beforeunload는 MSW보다 먼저 받아 멈추고, 실제로 페이지를 떠날 때(pagehide)만 가짜 서버를 끈다.
  window.addEventListener('beforeunload', (event) => event.stopImmediatePropagation());
  window.addEventListener('pagehide', () => worker.stop());
  await worker.start({ onUnhandledRequest: 'bypass' });
}
