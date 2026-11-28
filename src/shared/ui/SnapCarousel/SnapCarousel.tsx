import { Children, useCallback, useEffect, useRef, type ReactNode } from 'react';

export interface SnapCarouselProps {
  /** 현재 장(0부터). 바꾸면 그 장으로 넘어간다. */
  index: number;
  /** 스와이프로 장이 바뀌면 부른다. index를 바꿔서 생긴 이동에는 부르지 않는다. */
  onIndexChange: (index: number) => void;
  /** 보조 기술이 읽는 목록 이름. 예: '서비스 소개' */
  label: string;
  children: ReactNode;
  /** 장 사이 간격 등 바깥 틀 클래스. 예: 'gap-3 px-5' */
  className?: string;
  slideClassName?: string;
}

const STIFFNESS = 150;
const DAMPING = 25;
const SETTLE_MS = 1400;

function slideOffsets(el: HTMLElement): number[] {
  const slides = Array.from(el.children) as HTMLElement[];
  const first = slides[0]?.offsetLeft ?? 0;
  return slides.map((slide) => slide.offsetLeft - first);
}

function nearest(offsets: number[], left: number): number {
  let best = 0;
  let bestDistance = Infinity;
  offsets.forEach((offset, i) => {
    const distance = Math.abs(offset - left);
    if (distance < bestDistance) {
      best = i;
      bestDistance = distance;
    }
  });
  return best;
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** 한 장씩 넘기는 가로 목록. 스와이프와 바깥 제어(index)를 함께 받는다. */
export function SnapCarousel({ index, onIndexChange, label, children, className, slideClassName }: SnapCarouselProps) {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useRef(index);
  const target = useRef<number | null>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const glide = useRef<number | null>(null);
  const velocity = useRef(0);
  const onChangeRef = useRef(onIndexChange);
  onChangeRef.current = onIndexChange;

  const slides = Children.toArray(children);
  const count = slides.length;

  const report = useCallback((next: number) => {
    if (next === shown.current) return;
    shown.current = next;
    onChangeRef.current(next);
  }, []);

  const stopGlide = useCallback(() => {
    if (glide.current === null) return;
    window.cancelAnimationFrame(glide.current);
    glide.current = null;
    velocity.current = 0;
    if (ref.current) ref.current.style.scrollSnapType = '';
  }, []);

  const scrollToIndex = useCallback((next: number, smooth: boolean) => {
    const el = ref.current;
    if (!el) return;
    const offsets = slideOffsets(el);
    if (offsets.length === 0) return;
    const clamped = Math.max(0, Math.min(offsets.length - 1, next));
    const left = offsets[clamped] ?? 0;
    if (Math.abs(el.scrollLeft - left) < 1) {
      target.current = null;
      return;
    }
    target.current = clamped;
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => { target.current = null; }, SETTLE_MS);
    if (smooth && !prefersReducedMotion() && typeof window.requestAnimationFrame === 'function') {
      if (glide.current !== null) window.cancelAnimationFrame(glide.current);
      let pos = el.scrollLeft;
      let last: number | null = null;
      el.style.scrollSnapType = 'none';
      const step = (now: number) => {
        const dt = Math.min(0.032, last === null ? 1 / 60 : (now - last) / 1000);
        last = now;
        const force = -STIFFNESS * (pos - left) - DAMPING * velocity.current;
        velocity.current += force * dt;
        pos += velocity.current * dt;
        if (Math.abs(pos - left) < 0.5 && Math.abs(velocity.current) < 8) {
          el.scrollLeft = left;
          glide.current = null;
          velocity.current = 0;
          el.style.scrollSnapType = '';
          return;
        }
        el.scrollLeft = pos;
        glide.current = window.requestAnimationFrame(step);
      };
      glide.current = window.requestAnimationFrame(step);
    } else if (typeof el.scrollTo === 'function') {
      stopGlide();
      el.scrollTo({ left, behavior: 'auto' });
    } else {
      el.scrollLeft = left;
    }
  }, [stopGlide]);

  useEffect(() => {
    scrollToIndex(shown.current, false);
  }, [scrollToIndex]);

  useEffect(() => {
    if (index === shown.current) return;
    shown.current = index;
    scrollToIndex(index, true);
  }, [index, scrollToIndex]);

  useEffect(() => {
    const onResize = () => scrollToIndex(shown.current, false);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      clearTimeout(settleTimer.current);
      stopGlide();
    };
  }, [scrollToIndex, stopGlide]);

  const handleScroll = () => {
    const el = ref.current;
    if (!el) return;
    const current = nearest(slideOffsets(el), el.scrollLeft);
    if (target.current !== null) {
      if (current !== target.current) return;
      target.current = null;
      clearTimeout(settleTimer.current);
    }
    report(current);
  };

  const release = () => {
    stopGlide();
    target.current = null;
    clearTimeout(settleTimer.current);
  };

  return (
    <div
      ref={ref}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onScroll={handleScroll}
      onTouchStart={release}
      onPointerDown={release}
      className={[
        'flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        className,
      ].filter(Boolean).join(' ')}
    >
      {slides.map((slide, i) => (
        <div
          key={i}
          role="group"
          aria-roledescription="slide"
          aria-label={`${count}장 중 ${i + 1}번째`}
          className={['w-full shrink-0 grow-0 basis-full snap-start snap-always', slideClassName].filter(Boolean).join(' ')}
        >
          {slide}
        </div>
      ))}
    </div>
  );
}
