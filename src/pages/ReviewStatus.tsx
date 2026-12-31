import { useEffect, useState } from 'react';

import { MateIcon } from '@features/mate-post';
import { GlassCard } from '@shared/ui';

// 시안(irummate-verification-pending-draft): "요청 보냄"을 잠깐 보여 준 뒤 "확인 중"으로 넘기고, 안내 두 줄을 번갈아 보인다.
const SENT_MS = 1200;
const TIP_MS = 4000;
const TIPS = ['인증은 보통 하루 안에 끝나요.', '끝나면 알림으로 알려 드릴게요.'] as const;

function prefersReducedMotion() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function ReviewStatus() {
  const [reduced] = useState(prefersReducedMotion);
  const [checking, setChecking] = useState(reduced);
  const [tip, setTip] = useState(0);

  useEffect(() => {
    if (reduced) return undefined;
    const sent = window.setTimeout(() => setChecking(true), SENT_MS);
    const tips = window.setInterval(() => setTip((index) => (index + 1) % TIPS.length), TIP_MS);
    return () => {
      window.clearTimeout(sent);
      window.clearInterval(tips);
    };
  }, [reduced]);

  const fade = 'absolute inset-0 flex items-center justify-center gap-2.5 transition-[opacity,transform] duration-500 ease-irum-out motion-reduce:transition-none';

  return (
    <GlassCard className="mt-6 self-stretch">
      <div role="status" className="relative h-10 overflow-hidden">
        <p className={[fade, 'm-0', checking ? '-translate-y-4 opacity-0' : 'opacity-100'].join(' ')} aria-hidden={checking}>
          <span className="flex size-[26px] items-center justify-center rounded-pill bg-success" aria-hidden="true">
            <MateIcon name="check" className="size-3.5 text-fg-on-brand" />
          </span>
          <span className="text-body font-bold text-success">인증 요청을 보냈어요</span>
        </p>
        <p className={[fade, 'm-0', checking ? 'opacity-100' : 'translate-y-4 opacity-0'].join(' ')} aria-hidden={!checking}>
          <span className="size-[26px] animate-spin rounded-pill border-[3px] border-primary-soft-hover border-t-primary motion-reduce:animate-none" aria-hidden="true" />
          <span className="text-body font-bold text-fg-link">운영팀이 확인하고 있어요</span>
        </p>
      </div>
      {reduced ? (
        <div className="mt-3.5 text-center text-body-sm leading-[22px] text-fg-muted">
          {TIPS.map((text) => <p key={text} className="m-0">{text}</p>)}
        </div>
      ) : (
        <>
          <p className="sr-only">{TIPS.join(' ')}</p>
          <p className="relative m-0 mt-3.5 h-[22px] text-center text-body-sm leading-[22px] text-fg-muted" aria-hidden="true">
            {TIPS.map((text, index) => (
              <span key={text} className={['absolute inset-0 transition-opacity duration-500', index === tip ? 'opacity-100' : 'opacity-0'].join(' ')}>
                {text}
              </span>
            ))}
          </p>
        </>
      )}
    </GlassCard>
  );
}
