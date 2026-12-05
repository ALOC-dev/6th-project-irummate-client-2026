import { useCallback, useEffect, useState, type AnimationEvent } from 'react';

// 닫힘 애니메이션이 끝났다는 알림(animationend)이 오지 않아도(예: 탭이 뒤로 가서 멈춤) 이 시간 뒤에는 치운다.
const EXIT_FALLBACK_MS = 400;

// 움직일 수 없는 곳(동작 줄이기 설정, 애니메이션 API가 없는 테스트 환경)에서는 기다리지 않고 바로 치운다.
function canAnimate(): boolean {
  if (typeof window === 'undefined' || typeof Element.prototype.getAnimations !== 'function') return false;
  return !(typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/**
 * 열고 닫히는 창(시트·토스트 등)을 닫힘 애니메이션이 끝날 때까지 남겨 둔다.
 * - present: 그려야 하는지. closing: 닫히는 중(닫힘 애니메이션 클래스를 붙이고 누르기를 막는다).
 * - onAnimationEnd: 닫힘 애니메이션을 거는 요소에 단다. 그 요소 자신의 애니메이션이 끝나야 치운다.
 */
export function usePresence(open: boolean) {
  const [present, setPresent] = useState(open);
  const [closing, setClosing] = useState(false);

  // 렌더 중에 이전 값과 비교해 바로 맞춘다(한 번 더 그리는 effect 없이).
  if (open && (!present || closing)) {
    setPresent(true);
    setClosing(false);
  } else if (!open && present && !closing) {
    if (canAnimate()) setClosing(true);
    else setPresent(false);
  }

  useEffect(() => {
    if (!closing) return undefined;
    const timer = window.setTimeout(() => {
      setPresent(false);
      setClosing(false);
    }, EXIT_FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, [closing]);

  const onAnimationEnd = useCallback(
    (event: AnimationEvent<HTMLElement>) => {
      if (!closing || event.target !== event.currentTarget) return;
      setPresent(false);
      setClosing(false);
    },
    [closing],
  );

  return { present, closing, onAnimationEnd };
}
