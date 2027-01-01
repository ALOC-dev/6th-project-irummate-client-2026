import { useEffect, useRef, useState } from 'react';

import { introProgress, useSession } from '@features/auth';
import { Button, PageDots, SnapCarousel } from '@shared/ui';

import { IntroScene, type IntroSceneName } from './intro/IntroScene';
import { prefersReducedMotion } from './intro/useTimeline';
import { OnboardingWithdraw } from './OnboardingWithdraw';
import { useAdvanceStage } from './useAdvanceStage';

const SLIDES: ReadonlyArray<{ scene: IntroSceneName; title: string; body: string }> = [
  { scene: 'logo', title: '생활관 생활, 같이하면 더 편하니까', body: '룸메이트도, 밥 친구도 여기서 찾아요' },
  { scene: 'match', title: '나와 잘 맞는 룸메이트', body: '생활 패턴 설문으로 잘 맞는 사람을 추천해요' },
  { scene: 'chat', title: '바로 이어지는 채팅', body: '매칭되면 1:1 채팅으로 이야기를 나눠요' },
  { scene: 'mate', title: '함께하는 생활관 매이트', body: '밥 약속부터 공동구매까지 함께할 사람을 모아요' },
  { scene: 'lock', title: '믿을 수 있는 룸메이트 매칭', body: '생활관 인증을 마치면 인증된 사람끼리 매칭돼요' },
];

// 마지막 장의 열쇠로 잠그는 움직임(LockScene KEY_DELAYS + 스프링)이 끝나는 시간.
const LOCK_MS = 1300;

// ON-03 서비스 소개. 장마다 IntroScene을 보여 준다.
// 건너뛰기는 마지막 장으로 옮기고, 마지막 장의 '시작하기'를 누르면 문을 잠근 뒤 소개 완료 표시를 남기고 단계를 다시 판정한다(기본 정보로).
export default function IntroPage() {
  const { user } = useSession();
  const advance = useAdvanceStage();
  const [index, setIndex] = useState(0);
  const [locked, setLocked] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const last = index === SLIDES.length - 1;

  useEffect(() => () => clearTimeout(timer.current), []);

  const finish = () => {
    if (user) introProgress.markCompleted(user.id);
    void advance();
  };

  const start = () => {
    if (locked) return;
    setLocked(true);
    // 움직임 줄이기 설정이면 잠그는 움직임이 없으므로 기다리지 않는다.
    if (prefersReducedMotion()) finish();
    else timer.current = setTimeout(finish, LOCK_MS);
  };

  return (
    <main className="mx-auto flex h-dvh w-full max-w-[480px] flex-col">
      <h1 className="sr-only">서비스 소개</h1>
      <header className="flex min-h-[var(--topbar-height)] items-center justify-between px-4 pt-[var(--safe-area-top)]">
        <OnboardingWithdraw disabled={locked} />
        {last ? null : (
          <Button variant="ghost" size="sm" onClick={() => setIndex(SLIDES.length - 1)}>
            건너뛰기
          </Button>
        )}
      </header>
      <SnapCarousel
        index={index}
        onIndexChange={setIndex}
        label="서비스 소개"
        className="min-h-0 flex-1"
        slideClassName="flex flex-col items-center justify-center px-8 text-center"
      >
        {SLIDES.map((slide, i) => (
          <div key={slide.scene} className="flex w-full flex-col items-center">
            <IntroScene scene={slide.scene} active={i === index} locked={slide.scene === 'lock' && locked} />
            <h2 className="m-0 mt-6 break-keep text-title-1 font-semibold tracking-irum-tight text-fg-strong">{slide.title}</h2>
            <p className="m-0 mt-2 break-keep text-body text-fg-muted">{slide.body}</p>
          </div>
        ))}
      </SnapCarousel>
      <PageDots count={SLIDES.length} index={index} onSelect={setIndex} label="서비스 소개" className="justify-center py-4" />
      <div className="px-5 pt-2 pb-[calc(16px+var(--safe-area-bottom))]">
        <Button size="lg" fullWidth disabled={locked} onClick={() => (last ? start() : setIndex(index + 1))}>
          {last ? '시작하기' : '다음'}
        </Button>
      </div>
    </main>
  );
}
