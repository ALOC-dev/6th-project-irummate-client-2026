import { GlassCard } from '@shared/ui';

import { PROFILE_COPY } from '../../config/profileCopy';
import { scoreLabel, type ScoreLabel } from '../../model/compatibility';
import { CountUp } from '../CountUp';
import { ScoreBar } from '../ScoreBar';
import { SmileFace, type FaceMood } from '../SmileFace';

const MOOD: Record<ScoreLabel, FaceMood> = { 찰떡궁합: 'wink', '잘 맞아요': 'smile', 궁금해요: 'curious' };

// 상대 프로필의 생활 궁합. 큰 표정과 한마디 아래에 점수와 막대를 둔다.
export function CompatibilityCard({ score }: { score: number }) {
  const label = scoreLabel(score);
  return (
    <GlassCard>
      <div className="flex flex-col items-center gap-3 pb-4 pt-2">
        <SmileFace mood={MOOD[label]} className="h-[70px] w-[84px] text-fg-brand" />
        <p className="m-0 text-[22px] leading-[30px] font-extrabold tracking-irum-tight text-fg-strong">{label}</p>
      </div>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="m-0 text-body font-bold text-fg-strong">{PROFILE_COPY.compatibilityTitle}</h2>
        <p className="m-0 text-[26px] leading-7 font-extrabold tracking-irum-tight text-fg-brand">
          <CountUp value={score} active suffix="%" />
        </p>
      </div>
      <ScoreBar value={score} label={PROFILE_COPY.compatibilityTitle} />
    </GlassCard>
  );
}
