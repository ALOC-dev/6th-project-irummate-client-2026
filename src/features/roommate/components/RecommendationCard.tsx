import { profileAvatarSrc } from '@shared/lib';
import { Avatar, MetaLine, splitMeta } from '@shared/ui';

import { MATCH_COPY } from '../config/matchCopy';
import { cardTags } from '../model/cardTags';
import { displayScore } from '../model/compatibility';
import type { MatchCard } from '../model/matchCard';
import { toReactionView } from '../model/reactionState';
import { CountUp } from './CountUp';
import { RelationMark } from './RoommateIcon';
import { ScoreBar } from './ScoreBar';

// 오늘의 추천 카드 안쪽(v1.6 MC-01): 아바타·이름·학과·태그, 생활 궁합 점수와 막대.
// active가 켜지면(공개된 뒤) 점수가 올라간다.
export function RecommendationCardBody({ card, active }: { card: MatchCard; active: boolean }) {
  const score = displayScore(card.matchPercentage);
  const tags = cardTags(card);
  return (
    <div className="p-4">
      <div className="flex items-center gap-3">
        <Avatar name={card.displayName} src={profileAvatarSrc(card.imageUrl)} size={76} decorative />
        <div className="min-w-0 flex-1">
          <p className="m-0 truncate text-title-2 font-bold tracking-irum-tight text-fg-strong">{card.displayName}</p>
          {card.department ? <MetaLine items={splitMeta(card.department)} accentLast className="mt-0.5 text-caption text-fg-muted" /> : null}
          {tags.length > 0 ? (
            <ul className="m-0 mt-2 flex list-none flex-wrap gap-1.5 p-0">
              {tags.map((tag) => (
                <li key={tag} className="rounded-pill bg-primary-soft px-2 py-0.5 text-caption font-semibold text-fg-brand">
                  {tag}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
      {score === null ? null : (
        <div className="mt-3 rounded-[20px] bg-[linear-gradient(160deg,var(--color-blue-450)_0%,var(--color-primary)_60%,var(--color-blue-600)_100%)] px-4 py-3.5 text-fg-on-brand">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-body font-bold opacity-90">{MATCH_COPY.compatibility}</span>
            <span className="text-title-1 leading-none font-extrabold tracking-irum-tight text-sun-400">
              <CountUp value={score} active={active} suffix="%" />
            </span>
          </div>
          <ScoreBar value={active ? score : 0} label={MATCH_COPY.compatibility} onBrand />
        </div>
      )}
    </div>
  );
}

// 카드 오른쪽 위 관계 표시(공개된 뒤에만). 매칭 성사·확정은 체크, 한쪽 좋아요는 하트 방향.
export function CardRelationMark({ card }: { card: MatchCard }) {
  const { relation } = toReactionView(card.matchStatus);
  if (relation === 'sent') return <RelationMark kind="sent" size={30} />;
  if (relation === 'received') return <RelationMark kind="received" size={30} />;
  if (relation === 'matched' || relation === 'confirmed') return <RelationMark kind="matched" size={30} />;
  return null;
}
