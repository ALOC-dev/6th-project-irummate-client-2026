import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useLocation, useNavigationType } from 'react-router';

import { isMailOpening } from '@shared/lib';

import { fadeOutLeavingPage, isHandingOff, restoreTabScroll } from './previousPage';
import { prefersReducedMotion } from './reducedMotion';

/**
 * 화면이 바뀔 때 새 화면을 부드럽게 들여보낸다. 움직임은 온보딩(진행 막대·선택지)과 같은 미끄러지는 곡선을 짧게 쓴다.
 * transform·opacity만 바꾸고, 움직이는 동안 유리 요소의 흐림을 꺼(page-moving) 기기 부담을 줄인다(ADR 0032).
 * - slide: 새 화면으로 들어가면 오른쪽에서, 뒤로 가면 왼쪽에서 살짝 밀려 들어온다(채팅·알림처럼 쌓이는 화면).
 * - fade: 하단 탭으로 옮길 때는 새 탭을 바로 깔고 떠난 화면을 그 위에서 서서히 지운다. 탭마다 보던 스크롤 자리로 돌아간다.
 * 뒤로 가기(POP)는 어느 쪽이든 왼쪽에서 들어온다.
 *
 * 들어오는 화면만 움직인다. 화면 안의 fixed 요소(하단 탭·토스트)가 움직이는 동안만 함께 밀리지 않도록
 * 미는 거리는 짧게 두고, 끝나면 transform을 남기지 않는다.
 */
export type PageTransitionVariant = 'slide' | 'fade';

const SLIDE_PX = 36;
const FALLBACK_DURATION_MS = 420;
// 두 화면의 글자가 겹쳐 보이는 시간이라 짧게 둔다.
const TAB_FADE_MS = 160;
const FALLBACK_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

// 앱을 처음 열 때(또는 새로고침) 첫 화면은 움직이지 않는다.
let firstPageShown = false;

/** 움직임 값은 공통 UI 토큰(--duration-page, --ease-irum-glide)을 쓴다. 아직 없으면 비슷한 값으로 대신한다. */
function motionTokens() {
  const style = getComputedStyle(document.documentElement);
  const duration = Number.parseFloat(style.getPropertyValue('--duration-page'));
  const easing = style.getPropertyValue('--ease-irum-glide').trim();
  return {
    duration: Number.isFinite(duration) && duration > 0 ? duration : FALLBACK_DURATION_MS,
    easing: easing || FALLBACK_EASING,
  };
}

function play(element: HTMLElement, keyframes: Keyframe[]): Animation | undefined {
  const { duration, easing } = motionTokens();
  try {
    return element.animate(keyframes, { duration, easing });
  } catch {
    // 오래된 웹뷰가 linear() 곡선을 모르면 기본 곡선으로 다시 한다.
    return element.animate(keyframes, { duration, easing: FALLBACK_EASING });
  }
}

interface PageTransitionProps {
  variant: PageTransitionVariant;
  children: ReactNode;
  /** 움직이는 화면 요소. 밀어서 뒤로가기(EdgeSwipeBack)가 같은 요소를 손가락에 맞춰 옮긴다. */
  pageRef?: RefObject<HTMLDivElement | null>;
  /** 떠난 뒤 전환에 잠깐 쓸 수 있는 화면(로그인한 사용자의 탭·쌓이는 화면). */
  kept?: 'tab' | 'stack';
}

export function PageTransition({ variant, children, pageRef, kept }: PageTransitionProps) {
  const ownRef = useRef<HTMLDivElement>(null);
  const ref = pageRef ?? ownRef;
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useLayoutEffect(() => {
    if (!firstPageShown) {
      firstPageShown = true;
      return undefined;
    }
    // 밀어서 뒤로 온 화면은 이미 제자리에 보이고 있다.
    if (isHandingOff()) return undefined;
    // 봉투에서 퍼진 배경이 덮고 있다가 걷힌다(openMail).
    if (isMailOpening()) return undefined;
    if (kept === 'tab') restoreTabScroll(pathname);
    const element = ref.current;
    if (!element || typeof element.animate !== 'function' || prefersReducedMotion()) return undefined;

    const back = navigationType === 'POP';
    if (variant === 'fade' && !back && fadeOutLeavingPage(TAB_FADE_MS)) return undefined;
    const offset = back ? -SLIDE_PX : SLIDE_PX;
    const keyframes: Keyframe[] = variant === 'slide' || back
      ? [{ opacity: 0, transform: `translateX(${offset}px)` }, { opacity: 1, transform: 'translateX(0)' }]
      : [{ opacity: 0 }, { opacity: 1 }];
    const animation = play(element, keyframes);
    if (!animation) return undefined;
    const settle = () => element.classList.remove('page-moving');
    element.classList.add('page-moving');
    animation.onfinish = settle;
    return () => {
      settle();
      animation.cancel();
    };
    // 주소의 경로가 바뀔 때만 움직인다(?category= 같은 검색값만 바뀌면 그대로 둔다).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return <div ref={ref} data-swipe-page={kept}>{children}</div>;
}
