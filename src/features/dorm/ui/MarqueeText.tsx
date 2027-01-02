import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const FADE_PX = 8;
const LOOP_GAP_PX = 40;
const HOLD_MS = 1400;
const MS_PER_PX = 30;
const MIN_TRAVEL_MS = 3000;

function prefersReducedMotion() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// 양쪽 끝을 같은 폭으로 흐리게 지운다.
const FADE_MASK = `linear-gradient(to right, transparent 0, #000 ${FADE_PX}px, #000 calc(100% - ${FADE_PX}px), transparent 100%)`;

interface MarqueeTextProps {
  text: string;
  className?: string;
  /**
   * 왼쪽으로 FADE_PX만큼 넓혀서 멈춘 글자의 시작 위치를 다른 줄과 맞춘다.
   * 앞에 배지처럼 붙은 요소가 있으면 끄고, 그 요소와 글자 사이에 여백 경계를 둔다.
   */
  bleedLeft?: boolean;
  /**
   * 흐를 차례인지. 주지 않으면 혼자 계속 돈다.
   * true면 한 바퀴만 돌고 onPassEnd를 부르고, false면 처음 위치에 멈춰 있는다.
   * 여러 줄이 한꺼번에 움직이지 않게 부모가 한 줄씩 차례를 준다.
   */
  playing?: boolean;
  /** playing이 true인 채로 이 값이 바뀌면 한 바퀴를 다시 돈다(흐를 줄이 하나뿐일 때). */
  pass?: number;
  /** 한 줄에 다 들어가는지 바뀔 때 알린다. 부모가 차례를 넘길 줄을 고를 때 쓴다. */
  onOverflowChange?: (overflowing: boolean) => void;
  /** 한 바퀴를 다 돌았을 때 */
  onPassEnd?: () => void;
}

/**
 * 한 줄에 다 들어가지 않는 글자를 잠깐 멈췄다가 왼쪽으로 흘려 보내고,
 * 끝이 지나가면 간격을 두고 처음이 다시 들어온다(playing을 주지 않으면 계속 돈다).
 * 움직임 줄이기 설정이면 움직이지 않고 말줄임표로 자른다.
 */
export function MarqueeText({ text, className, bleedLeft = true, playing, pass = 0, onOverflowChange, onPassEnd }: MarqueeTextProps) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const trackRef = useRef<HTMLSpanElement>(null);
  const firstRef = useRef<HTMLSpanElement>(null);
  const [overflowing, setOverflowing] = useState(false);
  const [reduced] = useState(prefersReducedMotion);
  // 부모가 함수를 새로 만들어 넘겨도 애니메이션을 다시 시작하지 않도록 최신 값만 들고 있는다.
  const callbacks = useRef({ onOverflowChange, onPassEnd });
  useLayoutEffect(() => {
    callbacks.current = { onOverflowChange, onPassEnd };
  });

  useEffect(() => {
    const box = boxRef.current;
    const track = trackRef.current;
    const first = firstRef.current;
    if (!box || !track || !first || reduced) return undefined;
    let animation: Animation | undefined;

    const update = () => {
      animation?.cancel();
      animation = undefined;
      const textWidth = first.scrollWidth;
      // 아직 그려지지 않았거나 숨겨진 상태(너비 0)면 넘치지 않은 것으로 본다.
      const over = box.clientWidth > 0 && textWidth - (box.clientWidth - FADE_PX * 2) > 1;
      setOverflowing(over);
      callbacks.current.onOverflowChange?.(over);
      if (!over || playing === false || typeof track.animate !== 'function') return;
      const distance = textWidth + LOOP_GAP_PX;
      const travel = Math.max(distance * MS_PER_PX, MIN_TRAVEL_MS);
      const total = travel + HOLD_MS;
      animation = track.animate(
        [
          { transform: 'translateX(0)', offset: 0 },
          { transform: 'translateX(0)', offset: HOLD_MS / total },
          { transform: `translateX(-${distance}px)`, offset: 1 },
        ],
        { duration: total, iterations: playing ? 1 : Infinity, easing: 'linear' },
      );
      // 마지막 위치(-distance)는 뒤따르던 사본이 처음 자리에 온 모습이라, 끝나고 0으로 돌아가도 튀지 않는다.
      if (playing) animation.onfinish = () => callbacks.current.onPassEnd?.();
    };

    update();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : undefined;
    observer?.observe(box);
    return () => {
      observer?.disconnect();
      animation?.cancel();
    };
  }, [text, reduced, playing, pass]);

  if (reduced) {
    return <span className={['block min-w-0 truncate', className].filter(Boolean).join(' ')}>{text}</span>;
  }

  return (
    <span
      ref={boxRef}
      className={['block min-w-0 overflow-hidden px-2', bleedLeft ? '-mx-2' : '-mr-2', className].filter(Boolean).join(' ')}
      style={overflowing ? { WebkitMaskImage: FADE_MASK, maskImage: FADE_MASK } : undefined}
    >
      <span ref={trackRef} className={['inline-flex whitespace-nowrap', overflowing && playing !== false ? 'will-change-transform' : ''].join(' ')}>
        <span ref={firstRef}>{text}</span>
        {overflowing ? <span aria-hidden="true" style={{ paddingLeft: LOOP_GAP_PX }}>{text}</span> : null}
      </span>
    </span>
  );
}
