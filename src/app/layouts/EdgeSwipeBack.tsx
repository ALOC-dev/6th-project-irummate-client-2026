import { useEffect, useLayoutEffect, useRef, type PointerEvent, type RefObject } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { runtime } from '@shared/platform';

import { backActionFor, canGoBack } from '../router/backAction';

// 이만큼 움직이면 가로로 미는지 판단한다.
const LOCK_PX = 6;
// 화면 너비의 이 비율을 넘기거나, 이 속도(px/ms)로 튕기면 뒤로 간다.
const COMMIT_RATIO = 0.35;
const FLICK_SPEED = 0.45;
const FLICK_MIN_PX = 24;
const SETTLE_MS = 220;
// 뒤로 갔는데 화면이 바뀌지 않으면(예상 밖) 밀어 둔 화면을 되돌린다.
const RESTORE_MS = 1000;

interface Drag {
  pointerId: number;
  startX: number;
  startY: number;
  locked: boolean;
  distance: number;
  lastX: number;
  lastTime: number;
  speed: number;
}

/**
 * iOS 앱에서 화면 왼쪽 끝을 오른쪽으로 밀면 이전 화면으로 간다. 갈 곳은 Android 뒤로가기 버튼과 같다(backActionFor).
 * Android는 시스템 뒤로가기 제스처가 있어 두지 않는다.
 *
 * 왼쪽 끝 20px(화면 좌우 여백과 같은 폭)에 보이지 않는 띠를 두고 그 안에서 시작한 밀기만 받는다.
 * 띠는 머리글(z-10 이상)보다 아래라 뒤로 버튼을 가리지 않고, 세로 스크롤은 브라우저가 그대로 처리한다(touch-action: pan-y).
 */
export function EdgeSwipeBack({ pageRef }: { pageRef: RefObject<HTMLDivElement | null> }) {
  const navigate = useNavigate();
  const location = useLocation();
  const drag = useRef<Drag | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const reset = (page: HTMLElement | null) => {
    clearTimeout(timer.current);
    if (!page) return;
    page.style.removeProperty('transform');
    page.style.removeProperty('transition');
    page.classList.remove('page-moving');
  };

  // 화면이 바뀌면 밀어 둔 자리를 지운다. 들어오는 움직임(PageTransition)은 제자리에서 시작한다.
  useLayoutEffect(() => {
    const page = pageRef.current;
    return () => reset(page);
  }, [location.key, pageRef]);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (runtime.platform() !== 'ios') return null;

  const start = (event: PointerEvent) => {
    if (!event.isPrimary || drag.current) return;
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      locked: false,
      distance: 0,
      lastX: event.clientX,
      lastTime: event.timeStamp,
      speed: 0,
    };
  };

  const move = (event: PointerEvent) => {
    const current = drag.current;
    const page = pageRef.current;
    if (!current || !page || event.pointerId !== current.pointerId) return;
    const dx = event.clientX - current.startX;
    if (!current.locked) {
      const dy = Math.abs(event.clientY - current.startY);
      if (Math.max(Math.abs(dx), dy) < LOCK_PX) return;
      if (dx <= dy) {
        drag.current = null;
        return;
      }
      current.locked = true;
      reset(page);
      page.classList.add('page-moving');
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    }
    const elapsed = event.timeStamp - current.lastTime;
    if (elapsed > 0) current.speed = (event.clientX - current.lastX) / elapsed;
    current.lastX = event.clientX;
    current.lastTime = event.timeStamp;
    current.distance = Math.max(0, dx);
    page.style.transform = `translate3d(${current.distance}px, 0, 0)`;
  };

  const settle = (page: HTMLElement, to: string, done: () => void) => {
    page.style.transition = `transform ${SETTLE_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
    page.style.transform = to;
    timer.current = setTimeout(done, SETTLE_MS);
  };

  const finish = (event: PointerEvent, cancelled: boolean) => {
    const current = drag.current;
    const page = pageRef.current;
    if (!current || event.pointerId !== current.pointerId) return;
    drag.current = null;
    if (!page || !current.locked) return;

    const flicked = current.speed > FLICK_SPEED && current.distance > FLICK_MIN_PX;
    const committed = !cancelled && (flicked || (current.distance > window.innerWidth * COMMIT_RATIO && current.speed > -FLICK_SPEED));
    const action = backActionFor({ pathname: location.pathname, search: location.search, canGoBack: canGoBack() });
    if (!committed || action.type === 'exit-prompt') {
      settle(page, 'translate3d(0, 0, 0)', () => reset(page));
      return;
    }
    settle(page, 'translate3d(100%, 0, 0)', () => {
      timer.current = setTimeout(() => reset(page), RESTORE_MS);
      if (action.type === 'history-back') void navigate(-1);
      else void navigate(action.to, { replace: true });
    });
  };

  return (
    <div
      data-testid="edge-swipe-back"
      aria-hidden="true"
      className="fixed inset-y-0 left-0 z-[5] w-5 touch-pan-y"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={(event) => finish(event, false)}
      onPointerCancel={(event) => finish(event, true)}
    />
  );
}
