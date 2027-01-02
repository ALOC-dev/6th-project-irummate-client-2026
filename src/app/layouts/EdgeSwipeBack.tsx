import { useEffect, useLayoutEffect, useRef, type PointerEvent, type RefObject } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { runtime } from '@shared/platform';

import { backActionFor, canGoBack, historyIndex } from '../router/backAction';
import { attachPreviousPage, beginHandoff, detachPreviousPage, isHandingOff } from './previousPage';

// 이만큼 움직이면 가로로 미는지 판단한다.
const LOCK_PX = 6;
// 화면 너비의 이 비율을 넘기거나, 이 속도(px/ms)로 튕기면 뒤로 간다.
const COMMIT_RATIO = 0.35;
const FLICK_SPEED = 0.45;
const FLICK_MIN_PX = 24;
// 손을 놓은 뒤의 움직임. 처음 속도가 손가락 속도와 이어지도록 남은 거리와 속도로 시간을 정한다.
const SETTLE_EASING = 'cubic-bezier(0.32, 0.72, 0, 1)';
const SETTLE_EASING_START = 0.72 / 0.32;
const SETTLE_MIN_MS = 180;
const SETTLE_MAX_MS = 360;
// 이전 화면은 화면 너비의 이 비율만큼 왼쪽에서 따라 들어온다.
const PARALLAX = 0.28;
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
  width: number;
  // 뒤에 비치는 이전 화면. 보관한 화면이 없으면 null이고 배경만 보인다.
  previous: HTMLElement | null;
}

/**
 * iOS 앱에서 화면 왼쪽 끝을 오른쪽으로 밀면 이전 화면으로 간다. 갈 곳은 Android 뒤로가기 버튼과 같다(backActionFor).
 * Android는 시스템 뒤로가기 제스처가 있어 두지 않는다.
 *
 * 미는 동안 이전 화면(previousPage)이 뒤에서 함께 따라온다. 다 밀면 그 화면을 덮어 둔 채 기록을 뒤로 옮기고, 실제 화면이 그려지면 치운다.
 * 손가락을 따라갈 때는 React 상태를 바꾸지 않고 두 요소의 transform만 쓴다.
 *
 * 왼쪽 끝 20px(화면 좌우 여백과 같은 폭)에 보이지 않는 띠를 두고 그 안에서 시작한 밀기만 받는다.
 * 띠는 머리글(z-10 이상)보다 아래라 뒤로 버튼을 가리지 않고, 세로 스크롤은 브라우저가 그대로 처리한다(touch-action: pan-y).
 */
export function EdgeSwipeBack({ pageRef }: { pageRef: RefObject<HTMLDivElement | null> }) {
  const navigate = useNavigate();
  const location = useLocation();
  const drag = useRef<Drag | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // 손을 놓은 뒤 움직이는 중. 이때 다시 누르면 무시한다(넘어가던 화면이 멈추지 않게).
  const settling = useRef(false);

  const reset = (page: HTMLElement | null) => {
    clearTimeout(timer.current);
    settling.current = false;
    if (!page) return;
    page.style.removeProperty('transform');
    page.style.removeProperty('transition');
    page.style.removeProperty('--slide-top');
    page.classList.remove('page-moving', 'page-sliding');
  };

  const place = (page: HTMLElement, previous: HTMLElement | null, distance: number, width: number) => {
    page.style.transform = `translate3d(${distance}px, 0, 0)`;
    if (previous) previous.style.transform = `translate3d(${(distance - width) * PARALLAX}px, 0, 0)`;
  };

  // 화면이 바뀌면 밀어 둔 자리를 지운다. 들어오는 움직임(PageTransition)은 제자리에서 시작한다.
  useLayoutEffect(() => {
    const page = pageRef.current;
    return () => {
      reset(page);
      drag.current = null;
      if (!isHandingOff()) detachPreviousPage();
    };
  }, [location.key, pageRef]);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (runtime.platform() !== 'ios') return null;

  const start = (event: PointerEvent) => {
    if (!event.isPrimary || drag.current || settling.current) return;
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      locked: false,
      distance: 0,
      lastX: event.clientX,
      lastTime: event.timeStamp,
      speed: 0,
      width: window.innerWidth,
      // 누를 때 미리 붙여 자리를 계산해 둔다. 밀기 시작하는 순간에 멈칫하지 않는다.
      previous: canGoBack() ? attachPreviousPage(historyIndex() - 1) : null,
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
        detachPreviousPage();
        return;
      }
      current.locked = true;
      page.style.setProperty('--slide-top', `${window.scrollY}px`);
      page.classList.add('page-moving', 'page-sliding');
      current.previous?.classList.add('page-underlay-visible');
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    }
    const elapsed = event.timeStamp - current.lastTime;
    if (elapsed > 0) current.speed = (event.clientX - current.lastX) / elapsed;
    current.lastX = event.clientX;
    current.lastTime = event.timeStamp;
    current.distance = Math.max(0, dx);
    place(page, current.previous, current.distance, current.width);
  };

  const settle = (page: HTMLElement, { distance, speed, width, previous }: Drag, to: number, done: () => void) => {
    settling.current = true;
    const left = Math.abs(to - distance);
    const towards = Math.max((to > distance ? speed : -speed), 0.01);
    const duration = Math.round(Math.min(Math.max((left * SETTLE_EASING_START) / towards, SETTLE_MIN_MS), SETTLE_MAX_MS));
    const transition = `transform ${duration}ms ${SETTLE_EASING}`;
    page.style.transition = transition;
    if (previous) previous.style.transition = transition;
    place(page, previous, to, width);
    timer.current = setTimeout(done, duration);
  };

  const finish = (event: PointerEvent, cancelled: boolean) => {
    const current = drag.current;
    const page = pageRef.current;
    if (!current || event.pointerId !== current.pointerId) return;
    drag.current = null;
    if (!page || !current.locked) {
      detachPreviousPage();
      return;
    }

    const flicked = current.speed > FLICK_SPEED && current.distance > FLICK_MIN_PX;
    const committed = !cancelled && (flicked || (current.distance > current.width * COMMIT_RATIO && current.speed > -FLICK_SPEED));
    const action = backActionFor({ pathname: location.pathname, search: location.search, canGoBack: canGoBack() });
    if (!committed || action.type === 'exit-prompt') {
      settle(page, current, 0, () => {
        reset(page);
        detachPreviousPage();
      });
      return;
    }
    settle(page, current, current.width, () => {
      timer.current = setTimeout(() => reset(page), RESTORE_MS);
      beginHandoff();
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
