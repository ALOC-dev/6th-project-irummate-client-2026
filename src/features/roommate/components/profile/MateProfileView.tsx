import { useState } from 'react';

import { isAppError } from '@shared/api';
import { profileAvatarSrc } from '@shared/lib';
import { Avatar, BottomSheet, Button, EmptyState, GlassCard, Icon, IconButton, MetaLine, Skeleton, splitMeta } from '@shared/ui';

import { PROFILE_COPY } from '../../config/profileCopy';
import { useMatchReaction } from '../../hooks/useMatchActions';
import { useMateProfile } from '../../hooks/useMateProfile';
import { useMySurvey } from '../../hooks/useSurvey';
import { cardTags } from '../../model/cardTags';
import { displayScore, importantMatch, scoreLabel } from '../../model/compatibility';
import { isConfirmedOnly } from '../../model/matchCard';
import { isStaleReaction } from '../../model/matchingBlock';
import type { MatchCardStatus, ReactionView } from '../../model/reactionState';
import { ConfirmedMark } from '../ConfirmedMark';
import { CountUp } from '../CountUp';
import { CardTagPill, TraitTag } from '../TraitTag';
import { RelationMark, RoommateIcon } from '../RoommateIcon';
import { ScoreBar } from '../ScoreBar';
import { SmileFace } from '../SmileFace';
import { ProfileTabs, type ProfileTab } from './ProfileTabs';
import { TraitComparison } from './TraitComparison';

export type RejectConfirm = 'exclude' | 'decline';

export interface MateProfileViewProps {
  mateId: string;
  tab: ProfileTab;
  onTabChange(tab: ProfileTab): void;
  // 열려 있는 확인 시트. 페이지가 주소(?confirm=)로 관리해 기록 뒤로가기로 닫힌다.
  confirm: RejectConfirm | null;
  onOpenConfirm(kind: RejectConfirm): void;
  onCloseConfirm(): void;
  onBack(): void;
  onGoMatch(): void;
  // 좋아요가 받아들여짐. 바뀐 상태로 페이지가 결과 화면 이동을 정한다.
  onLiked(next: MatchCardStatus | null): void;
  // 매칭 제외·거절하기가 받아들여짐. 페이지가 이 안내와 함께 매칭 탭으로 간다.
  onRejected(toast: string): void;
  // 머리글의 신고 버튼. 넘기지 않으면 버튼이 없다. 이름은 확인창에 보여 줄 값이다.
  onReport?(name: string): void;
  // 머리글의 차단하기. 넘기지 않으면 버튼이 없다.
  onBlock?(name: string): void;
}

const TAB_ITEMS = [
  { key: 'life', label: PROFILE_COPY.tabs.life },
  { key: 'intro', label: PROFILE_COPY.tabs.intro },
] as const;

function Pill({ kind }: { kind: 'received' | 'sent' }) {
  return (
    <CardTagPill icon={<RelationMark kind={kind} size={16} />}>
      {kind === 'received' ? PROFILE_COPY.likedMe : PROFILE_COPY.likedByMe}
    </CardTagPill>
  );
}

interface ActionsProps {
  reaction: ReactionView;
  busy: boolean;
  onLike(): void;
  onOpenConfirm(kind: RejectConfirm): void;
}

// 하단 버튼: 매칭 성사 전 "매칭 제외 + 좋아요", 성사 뒤 "거절하기" 하나(최종 확정이면 흐리게), 종료 등은 사유만.
function Actions({ reaction, busy, onLike, onOpenConfirm }: ActionsProps) {
  if (reaction.notice) {
    return <p className="m-0 text-center text-body-sm text-fg-muted">{reaction.notice}</p>;
  }
  if (reaction.reject === 'decline') {
    return (
      <Button size="lg" variant="secondary" fullWidth disabled={busy || reaction.rejectDisabled} onClick={() => onOpenConfirm('decline')}>
        {PROFILE_COPY.decline}
      </Button>
    );
  }
  const primary =
    reaction.primary === 'heartSent' ? (
      <Button size="lg" variant="secondary" fullWidth disabled>
        {PROFILE_COPY.likeSent}
      </Button>
    ) : reaction.primary === 'heart' || reaction.primary === 'heartAndMatch' ? (
      <Button size="lg" fullWidth loading={busy} loadingLabel="좋아요를 보내는 중" onClick={onLike}>
        {reaction.primary === 'heartAndMatch' ? PROFILE_COPY.likeAndMatch : PROFILE_COPY.like}
      </Button>
    ) : null;
  return (
    <div className="flex gap-2">
      {reaction.reject === 'exclude' ? (
        <Button size="lg" variant="secondary" className="shrink-0 whitespace-nowrap" disabled={busy} onClick={() => onOpenConfirm('exclude')}>
          {PROFILE_COPY.exclude}
        </Button>
      ) : null}
      <div className="flex flex-1">{primary}</div>
    </div>
  );
}

// 메이트 프로필(v1.6 MC-02): 사람 정보, 생활 궁합, 생활 패턴·소개 탭, 하단 버튼, 제외·거절 확인 시트.
export function MateProfileView(props: MateProfileViewProps) {
  const { mateId, tab, onTabChange, confirm, onOpenConfirm, onCloseConfirm, onBack, onGoMatch, onLiked, onRejected, onReport, onBlock } = props;
  const profile = useMateProfile(mateId);
  const confirmedOnly = profile.status === 'found' && isConfirmedOnly(profile.card);
  const mySurvey = useMySurvey(!confirmedOnly);
  const react = useMatchReaction();
  const [error, setError] = useState<string | null>(null);

  const header = (
    <header className="sticky-bar z-10 bg-glass-bar [backdrop-filter:var(--glass-filter)]">
      <div className="sticky-bar-row flex min-h-[var(--topbar-height)] items-center px-2">
        <IconButton label={PROFILE_COPY.back} variant="ghost" size="sm" onClick={onBack}>
          <RoommateIcon name="chevron-left" className="size-6 text-fg-strong" />
        </IconButton>
        {onReport && profile.status === 'found' && !profile.card.withdrawn ? (
          <span className="ml-auto flex items-center">
            {onBlock ? (
              <button
                type="button"
                className="h-11 rounded-pill px-2 text-body-sm font-semibold text-danger active:opacity-60 focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
                onClick={() => onBlock(profile.card.displayName)}
              >
                차단하기
              </button>
            ) : null}
            <IconButton label="프로필 신고" variant="ghost" size="sm" onClick={() => onReport(profile.card.displayName)}>
              <Icon name="report" className="size-[22px] text-fg-strong" />
            </IconButton>
          </span>
        ) : null}
      </div>
    </header>
  );

  if (profile.status === 'loading') {
    return (
      <>
        {header}
        <div role="status" className="flex flex-col items-center gap-3 px-5 pt-8">
          <span className="sr-only">불러오는 중</span>
          <Skeleton className="size-[88px] rounded-pill" />
          <Skeleton className="mt-1 h-6 w-28" />
          <Skeleton className="h-4 w-40" />
          <div className="flex gap-1.5">
            <Skeleton className="h-6 w-14" />
            <Skeleton className="h-6 w-16" />
            <Skeleton className="h-6 w-12" />
          </div>
          <Skeleton className="mt-4 h-32 w-full rounded-card" />
        </div>
      </>
    );
  }
  if (profile.status !== 'found') {
    return (
      <>
        {header}
        <EmptyState
          art="user"
          title={PROFILE_COPY.notFoundTitle}
          description={PROFILE_COPY.notFoundDescription}
          action={<Button onClick={onGoMatch}>{PROFILE_COPY.goMatch}</Button>}
        />
      </>
    );
  }

  const { card, reaction } = profile;
  const name = card.displayName;
  if (confirmedOnly) {
    return (
      <>
        {header}
        <section className="mx-auto flex w-full max-w-[480px] flex-col items-center gap-2.5 px-5 pt-5 text-center">
          <ConfirmedMark className="size-[88px]" />
          <h1 className="m-0 text-title-1 leading-8 font-bold tracking-irum-tight text-fg-strong">{name}</h1>
          <p className="m-0 text-body-sm font-semibold text-fg-brand">{PROFILE_COPY.confirmed}</p>
          <p className="m-0 break-keep text-body-sm text-fg-muted">
            {card.withdrawn ? PROFILE_COPY.confirmedWithdrawn : PROFILE_COPY.confirmedOnly}
          </p>
        </section>
      </>
    );
  }
  const score = displayScore(card.matchPercentage);
  const comparison = importantMatch(card.preferredAnswers, mySurvey.data?.draft.answers ?? {});

  const fail = (caught: unknown) => {
    if (isStaleReaction(caught)) setError(PROFILE_COPY.staleReaction);
    else setError(isAppError(caught) ? caught.message : PROFILE_COPY.reactionFailed);
  };
  const like = () => {
    setError(null);
    react.mutate({ mateId, reaction: 'HEART' }, { onSuccess: onLiked, onError: fail });
  };
  const reject = () => {
    if (!confirm) return;
    setError(null);
    const toast = confirm === 'exclude' ? PROFILE_COPY.excludedToast(name) : PROFILE_COPY.declinedToast(name);
    react.mutate({ mateId, reaction: 'REJECT' }, { onSuccess: () => onRejected(toast), onError: (caught) => { onCloseConfirm(); fail(caught); } });
  };

  const panelId = `mate-${mateId}`;
  return (
    <div className="flex min-h-dvh flex-col">
      {header}
      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-5 px-5 pb-6 pt-5">
        <section className="flex flex-col items-center gap-2.5 text-center">
          <Avatar name={name} src={profileAvatarSrc(card.imageUrl)} size={88} decorative />
          <div>
            <h1 className="m-0 text-title-1 leading-8 font-bold tracking-irum-tight text-fg-strong">{name}</h1>
            {card.department ? <MetaLine items={splitMeta(card.department)} accentLast className="text-body-sm text-fg-muted" /> : null}
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {reaction.likedMe ? <Pill kind="received" /> : null}
            {reaction.likedByMe ? <Pill kind="sent" /> : null}
            {cardTags(card).map((tag) => <TraitTag key={tag.kind} tag={tag} />)}
          </div>
        </section>

        {score === null ? null : (
          <section className="rounded-card bg-[linear-gradient(160deg,var(--color-blue-450)_0%,var(--color-primary)_60%,var(--color-blue-600)_100%)] p-5 text-fg-on-brand shadow-brand">
            <div className="mb-3 flex items-end justify-between">
              <div>
                <h2 className="m-0 text-caption font-semibold opacity-85">{PROFILE_COPY.compatibilityTitle}</h2>
                <p className="m-0 text-[36px] leading-[42px] font-extrabold tracking-irum-tight text-sun-400">
                  <CountUp value={score} active suffix="%" />
                </p>
              </div>
              <span className="inline-flex flex-col items-center gap-1 text-title-3 font-bold text-sun-400">
                <SmileFace className="h-9 w-[42px] text-fg-on-brand" />
                {scoreLabel(score)}
              </span>
            </div>
            <ScoreBar value={score} label={PROFILE_COPY.compatibilityTitle} onBrand />
          </section>
        )}

        <ProfileTabs value={tab} items={TAB_ITEMS} onChange={onTabChange} panelId={panelId} />
        <div role="tabpanel" id={`${panelId}-${tab}`} aria-labelledby={`${panelId}-tab-${tab}`}>
          {tab === 'life' ? (
            <TraitComparison comparison={comparison} mateName={name} />
          ) : (
            <GlassCard>
              <p className="m-0 text-body leading-6 whitespace-pre-wrap break-words text-fg-body">{card.introduce || PROFILE_COPY.noIntro}</p>
            </GlassCard>
          )}
        </div>
      </div>

      <div className="flex-1" />
      {/* 버튼 뒤로 지나가는 글자가 비쳐 겹치지 않게 아래쪽을 흐린다. */}
      <div className="sticky bottom-0 isolate px-5 pb-[calc(20px+var(--safe-area-bottom))] pt-4 before:absolute before:inset-0 before:-z-10 before:bg-glass-bar before:[backdrop-filter:var(--glass-filter)] before:[mask-image:linear-gradient(transparent,black_20px,black_calc(100%-var(--safe-area-bottom)),transparent)]">
        {error ? (
          <p role="alert" className="m-0 mb-2 text-center text-body-sm text-danger">
            {error}
          </p>
        ) : null}
        <Actions reaction={reaction} busy={react.isPending} onLike={like} onOpenConfirm={onOpenConfirm} />
      </div>

      <BottomSheet
        open={confirm !== null}
        title={confirm === 'decline' ? PROFILE_COPY.declineTitle(name) : PROFILE_COPY.excludeTitle}
        onClose={onCloseConfirm}
        footer={(
          <div className="flex gap-2">
            <Button size="lg" variant="secondary" fullWidth onClick={onCloseConfirm}>
              {PROFILE_COPY.cancel}
            </Button>
            <Button size="lg" variant="danger" fullWidth loading={react.isPending} loadingLabel="처리 중" onClick={reject}>
              {confirm === 'decline' ? PROFILE_COPY.declineConfirm : PROFILE_COPY.excludeConfirm}
            </Button>
          </div>
        )}
      >
        <div className="flex items-start gap-2.5 rounded-control bg-danger-soft px-3.5 py-3 ring-1 ring-inset ring-danger-soft-hover">
          <Icon name="warning" className="mt-px size-5 shrink-0 text-coral-600" />
          <p className="m-0 text-body-sm leading-[21px] text-fg-body">
            {confirm === 'decline' ? PROFILE_COPY.declineBody : PROFILE_COPY.excludeBody(name)}
          </p>
        </div>
      </BottomSheet>
    </div>
  );
}
