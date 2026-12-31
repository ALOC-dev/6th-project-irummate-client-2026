import { SchoolLogo } from '@shared/ui';

import { ChatScene } from './ChatScene';
import { LockScene } from './LockScene';
import { MateScene } from './MateScene';
import { MatchScene } from './MatchScene';

export type IntroSceneName = 'logo' | 'match' | 'chat' | 'mate' | 'lock';

export interface IntroSceneProps {
  scene: IntroSceneName;
  /** 이 장이 보이는 동안 true. 켜질 때마다 처음부터 재생한다. */
  active: boolean;
  /** lock 장면에서 true가 되면 열쇠로 문을 잠근다(인증·시작 버튼을 누를 때). */
  locked?: boolean;
  className?: string;
}

/** 가입 소개 슬라이드의 움직이는 그림. 꾸밈 요소라 보조 기술에서 숨긴다. */
export function IntroScene({ scene, active, locked = false, className }: IntroSceneProps) {
  return (
    <div
      aria-hidden="true"
      className={['relative mx-auto h-[340px] w-full max-w-[320px] [@media(max-height:660px)]:h-[280px]', className].filter(Boolean).join(' ')}
    >
      {/* 낮은 화면에서는 제목·설명이 잘리지 않게 그림만 줄인다. */}
      <div className="grid h-[340px] w-full origin-top place-items-center [@media(max-height:660px)]:scale-[0.82]">
        {scene === 'logo' ? <SchoolLogo active={active} className="w-[232px]" /> : null}
        {scene === 'match' ? <MatchScene active={active} /> : null}
        {scene === 'chat' ? <ChatScene active={active} /> : null}
        {scene === 'mate' ? <MateScene active={active} /> : null}
        {scene === 'lock' ? <LockScene active={active} locked={locked} /> : null}
      </div>
    </div>
  );
}
