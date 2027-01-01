import { useEffect } from 'react';

import { profileAvatarSrc } from '@shared/lib';
import { Avatar, Button, GlassCard } from '@shared/ui';

import { RESULT_COPY } from '../../config/resultCopy';
import { useMateProfile } from '../../hooks/useMateProfile';
import { useMySurvey } from '../../hooks/useSurvey';
import { displayScore, importantMatch } from '../../model/compatibility';
import { isConfirmedOnly } from '../../model/matchCard';
import { CountUp } from '../CountUp';

export interface MatchResultViewProps {
  mateId: string;
  onBack(): void;
  // 상대와의 채팅방으로 간다(방을 못 찾으면 채팅 목록). 방 목록을 불러오는 동안은 chatLoading.
  onStartChat(): void;
  chatLoading?: boolean;
  // 결과를 보여 줄 상태가 아니면(좋아요 전·없는 사람 등) 프로필로 보낸다.
  onNotResult(): void;
  // 내 사진 자리. 페이지가 내 프로필에서 넘긴다. 없으면 기본 이루매.
  me?: { name: string; profileImageUrl: string | null };
}

const HEART = 'M12 20.5C7 17.2 2.5 13.3 2.5 8.6 2.5 5.7 4.8 3.5 7.6 3.5c1.8 0 3.4.9 4.4 2.4 1-1.5 2.6-2.4 4.4-2.4 2.8 0 5.1 2.2 5.1 5.1 0 4.7-4.5 8.6-9.5 11.9Z';

// 두 사람 사이 표시(v1.6): 매칭 성사는 양쪽 화살표와 하트, 좋아요 보냄은 한쪽 화살표와 하트.
function Between({ matched }: { matched: boolean }) {
  if (matched) {
    return (
      <svg aria-hidden="true" width="74" height="24" viewBox="0 0 74 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-coral-550">
        <path d="M3 12h17" />
        <path d="M6.2 8.8L3 12l3.2 3.2" />
        <path d="M54 12h17" />
        <path d="M67.8 8.8L71 12l-3.2 3.2" />
        <path d={HEART} transform="translate(25 0)" fill="currentColor" />
      </svg>
    );
  }
  return (
    <span aria-hidden="true" className="flex items-center gap-2.5 text-coral-550">
      <svg width="40" height="22" viewBox="0 0 40 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 11h34" />
        <path d="M33.8 7.8L37 11l-3.2 3.2" />
      </svg>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <path d={HEART} />
      </svg>
    </span>
  );
}

// 매칭 결과(v1.6 MC-03): 매칭 성사 / 좋아요 보냄 두 모양. 모양은 카드 상태 표시(relation)로만 고른다.
export function MatchResultView({ mateId, onBack, onStartChat, chatLoading = false, onNotResult, me }: MatchResultViewProps) {
  const profile = useMateProfile(mateId);
  const mySurvey = useMySurvey();
  const relation = profile.status === 'found' ? profile.reaction.relation : null;
  // 확정 관계만 남은 상대는 궁합·사진이 없어 결과 화면 대신 프로필에서 확정 상태만 보인다.
  const showable =
    profile.status === 'found' && !isConfirmedOnly(profile.card) &&
    (relation === 'matched' || relation === 'confirmed' || relation === 'sent');
  const settled = profile.status !== 'loading';

  useEffect(() => {
    if (settled && !showable) onNotResult();
  }, [settled, showable, onNotResult]);

  if (profile.status !== 'found' || !showable) {
    return (
      <div role="status" className="flex min-h-dvh items-center justify-center">
        <span className="size-8 animate-spin rounded-pill border-[3px] border-primary-soft-hover border-t-primary motion-reduce:animate-none" aria-hidden="true" />
        <span className="sr-only">불러오는 중</span>
      </div>
    );
  }

  const { card } = profile;
  const name = card.displayName;
  const matched = relation !== 'sent';
  const score = displayScore(card.matchPercentage);
  const important = importantMatch(card.preferredAnswers, mySurvey.data?.draft.answers ?? {});

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col pb-[var(--safe-area-bottom)]">
      <div className="flex flex-1 flex-col justify-center pt-[136px]">
        <section className="flex flex-col items-center px-5 pb-7 text-center text-fg-strong">
          <div role="img" aria-label={RESULT_COPY.avatarsLabel(name)} className="mb-3.5 flex items-center gap-2.5">
            <Avatar name={me?.name} src={profileAvatarSrc(me?.profileImageUrl)} size={72} decorative className="ring-4 ring-fg-on-brand" />
            <Between matched={matched} />
            <Avatar name={name} src={profileAvatarSrc(card.imageUrl)} size={72} decorative className="ring-4 ring-fg-on-brand" />
          </div>
          <h1 className="m-0 text-title-1 leading-8 font-extrabold tracking-irum-tight">
            {matched ? (
              RESULT_COPY.matchedLine(name)
            ) : (
              <>
                {RESULT_COPY.sentLine1(name)}
                <br />
                {RESULT_COPY.sentLine2}
              </>
            )}
          </h1>
          <p className="m-0 mt-2 text-body-sm text-fg-muted">{matched ? RESULT_COPY.matchedSub : RESULT_COPY.sentSub}</p>
        </section>
        <div className="px-5">
          <GlassCard className="shadow-md">
            <dl className="m-0 grid grid-cols-2 text-center">
              <div className="flex flex-col-reverse">
                <dt className="text-caption font-semibold text-fg-muted">{RESULT_COPY.importantMatch}</dt>
                <dd className="m-0 text-title-1 font-extrabold text-mint-600">
                  {important.total > 0 ? `${important.matched}/${important.total}` : '-'}
                </dd>
              </div>
              <div className="flex flex-col-reverse border-l border-border-subtle">
                <dt className="text-caption font-semibold text-fg-muted">{RESULT_COPY.compatibility}</dt>
                <dd className="m-0 text-title-1 font-extrabold text-primary">
                  {score === null ? '-' : <CountUp value={score} active suffix="%" />}
                </dd>
              </div>
            </dl>
          </GlassCard>
        </div>
      </div>
      <div className="flex flex-col gap-3 px-5 pb-6 pt-6">
        <div className="flex items-center gap-3 rounded-card bg-primary-soft p-4">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[22px] shrink-0 text-primary" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4" />
            <path d="M12 8h.01" />
          </svg>
          <p className="m-0 text-body-sm font-semibold text-[var(--color-blue-800)]">
            {RESULT_COPY.info[0]}
            <br />
            {RESULT_COPY.info[1]}
          </p>
        </div>
        {matched ? (
          <Button size="lg" fullWidth loading={chatLoading} onClick={onStartChat}>
            {RESULT_COPY.startChat}
          </Button>
        ) : null}
        <Button size="lg" fullWidth variant={matched ? 'secondary' : 'primary'} onClick={onBack}>
          {RESULT_COPY.back}
        </Button>
      </div>
    </div>
  );
}
