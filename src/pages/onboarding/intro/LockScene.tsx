import { useEffect, useState } from 'react';

import { CheckMark } from '@shared/ui';

import { cx, SPRING } from './parts';
import { prefersReducedMotion, useTimeline } from './useTimeline';

const LOCK_DELAYS = [420, 760] as const;
const KEY_DELAYS = [620, 300] as const;
const AUTO_LOCK_MS = 1700;

export function LockScene({ active, locked }: { active: boolean; locked: boolean }) {
  const step = useTimeline(active, LOCK_DELAYS);
  const autoLock = useAutoLock(active);
  const keyStep = useTimeline(active && (locked || autoLock), KEY_DELAYS);
  const closed = step >= 1;
  const lockShown = step >= 2;
  const latched = keyStep >= 2;

  return (
    <div className="relative grid h-full w-full place-items-center">
      <span className="absolute bottom-10 h-4 w-[180px] rounded-pill bg-primary-soft-hover blur-md" />
      <div className="relative -mt-8 h-[200px] w-[150px] [perspective:720px]">
        <div className="absolute inset-0 overflow-hidden rounded-t-[75px] rounded-b-[8px] bg-linear-to-b from-(--color-blue-50) to-(--color-blue-100)">
          <span className="absolute inset-x-6 bottom-0 h-10 rounded-t-[14px] bg-(--color-blue-200) opacity-60" />
        </div>
        <div
          className={cx(
            'absolute inset-0 origin-left rounded-t-[75px] rounded-b-[8px] bg-linear-to-b from-(--color-blue-400) via-primary to-primary-strong shadow-brand',
            'transition-transform duration-[var(--duration-spring)] ease-irum-bounce motion-reduce:transition-none [transform-style:preserve-3d]',
          )}
          style={{ transform: closed ? 'rotateY(0deg)' : 'rotateY(-74deg)' }}
        >
          <span className="absolute inset-x-5 top-6 h-[74px] rounded-t-[56px] rounded-b-[8px] bg-fg-on-brand/12" />
          <span className="absolute inset-x-5 bottom-5 h-[62px] rounded-[8px] bg-fg-on-brand/12" />
          <div
            className={cx('absolute left-[58%] top-[41%] h-[60px] w-12', SPRING, 'ease-irum-bounce')}
            style={{ transform: lockShown ? 'scale(1)' : 'scale(0.4)', opacity: lockShown ? 1 : 0 }}
          >
            <svg viewBox="0 0 48 60" className="absolute inset-0 overflow-visible">
              <path
                fillRule="evenodd"
                className="transition-transform duration-[var(--duration-spring)] ease-irum-bounce motion-reduce:transition-none"
                style={{ fill: 'var(--color-white)', transform: latched ? 'translateY(0)' : 'translateY(-9px)' }}
                d="M24 2c-8.3 0-14 6-14 14v10h6V16c0-4.8 3.3-8 8-8s8 3.2 8 8v10h6V16C38 8 32.3 2 24 2Z"
              />
              <rect x="4" y="22" width="40" height="38" rx="9" style={{ fill: 'var(--color-white)' }} />
              <circle cx="24" cy="38" r="4.2" style={{ fill: 'var(--color-primary)' }} />
              <rect x="22" y="40" width="4" height="9" rx="2" style={{ fill: 'var(--color-primary)' }} />
            </svg>
            <span
              className="absolute left-[13px] top-[38px] h-11 w-[22px] origin-top transition-[transform,opacity] ease-irum-glide motion-reduce:transition-none"
              style={{
                transform: keyStep >= 1 ? (keyStep >= 2 ? 'translateY(0) rotate(90deg) scale(0.7)' : 'translateY(0) rotate(90deg)') : keyStep >= 0 ? 'translateY(0)' : 'translateY(150px)',
                opacity: keyStep >= 0 && keyStep < 2 ? 1 : 0,
                transitionDuration: keyStep >= 2 ? '260ms' : keyStep >= 1 ? '300ms' : 'var(--duration-spring)',
              }}
            >
              <svg viewBox="0 0 22 44" className="size-full drop-shadow-[0_4px_8px_var(--color-primary-soft-hover)]">
                <path
                  style={{ fill: 'var(--color-blue-300)' }}
                  fillRule="evenodd"
                  d="M8.5 0h5v4h3v4h-3v3h2v4h-2v8.3a10 10 0 1 1-5 0V0Zm2.5 28.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"
                />
              </svg>
            </span>
          </div>
        </div>
      </div>
      <CheckMark checked={latched} className="absolute bottom-1 size-11 drop-shadow-[0_8px_16px_var(--color-primary-soft-hover)]" />
    </div>
  );
}

// 장에 들어오고 잠시 뒤 스스로 잠근다. 움직임 줄이기 설정이면 처음부터 잠긴 모습이다.
function useAutoLock(active: boolean): boolean {
  const [autoLock, setAutoLock] = useState(false);
  useEffect(() => {
    if (!active) {
      setAutoLock(false);
      return undefined;
    }
    if (prefersReducedMotion()) {
      setAutoLock(true);
      return undefined;
    }
    const timer = setTimeout(() => setAutoLock(true), AUTO_LOCK_MS);
    return () => clearTimeout(timer);
  }, [active]);
  return autoLock;
}
