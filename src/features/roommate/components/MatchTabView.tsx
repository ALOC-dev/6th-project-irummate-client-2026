import type { ReactNode } from 'react';

import { isAppError } from '@shared/api';
import { Button, EmptyState, type EmptyStateTone, type IconName, SkeletonList } from '@shared/ui';

import { MATCH_COPY } from '../config/matchCopy';
import { useKstNow } from '../hooks/useKstNow';
import { useMatchingPhase } from '../hooks/useMatchingPhase';
import { useRecommendations } from '../hooks/useRecommendations';
import { useMySurvey } from '../hooks/useSurvey';
import { ddayLabel } from '../model/applicationDeadline';
import { kstToday, monthDayLabel } from '../model/kstDate';
import type { MatchingBlock } from '../model/matchingBlock';
import { canEditSurvey, canSubmitSurvey, type MatchingPeriod, type MatchingPhase } from '../model/matchingPhase';
import type { LikeFilter } from '../model/recommendationGroups';
import { RecommendationList } from './RecommendationList';
import { TodayRecommendations } from './TodayRecommendations';
import { TodayRequestCard } from './TodayRequestCard';

export interface MatchTabViewProps {
  // 오늘 카드 공개 기록을 사용자별로 나눈다.
  userId: string;
  filter: LikeFilter;
  onFilterChange(filter: LikeFilter): void;
  onOpenMate(mateId: string): void;
  onOpenSurvey(): void;
  // 서버가 동의 없음으로 막았을 때 추천 자리에 보일 동의 화면. 모두 동의했으면 null. 페이지가 terms의 것을 넘긴다.
  consentPanel?: ReactNode;
  // 추천 받기 대신 consentPanel을 보일지: 빠진 동의가 확인됐거나(읽기 전·실패면 false) 기숙사 인증 전
  needsConsent?: boolean;
  now?: Date;
}

function Loading() {
  return <SkeletonList variant="card" count={4} className="px-5 pt-4" />;
}

interface NoticeProps {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: IconName;
  tone?: EmptyStateTone;
}

function Notice({ title, description, action, icon = 'sparkle', tone = 'empty' }: NoticeProps) {
  return <EmptyState art={icon} tone={tone} title={title} description={description} action={action} />;
}

interface SurveyGuideProps {
  phase: MatchingPhase;
  period: MatchingPeriod | null;
  // undefined: 내 설문을 불러오는 중
  hasSurvey: boolean | undefined;
  // 내 설문 조회가 실패함(설문이 없는 것은 실패가 아니라 hasSurvey false). 있으면 설문 유무를 모르므로 오류 안내만 보인다.
  loadError?: { network: boolean; retry(): void };
  onOpenSurvey(): void;
}

// 매칭 시작 전: v1.6 매칭 화면 대신 설문 안내와 설문 버튼만 보인다. 설문을 낸 뒤에는 "설문 수정".
function SurveyGuide({ phase, period, hasSurvey, loadError, onOpenSurvey }: SurveyGuideProps) {
  const title = MATCH_COPY.beforeStartTitle(monthDayLabel(period?.matchStartDate ?? null));
  if (loadError) {
    // 연결 끊김·서버 오류로 설문 유무를 모르면 "설문 시작"을 잘못 보이지 않도록 다시 시도만 안내한다.
    return (
      <Notice
        tone="error"
        icon="users"
        title={MATCH_COPY.errorTitle}
        description={loadError.network ? MATCH_COPY.networkDescription : MATCH_COPY.errorDescription}
        action={<Button variant="secondary" onClick={loadError.retry}>{MATCH_COPY.retry}</Button>}
      />
    );
  }
  if (hasSurvey === undefined) return <Notice icon="clipboard" title={title} description={MATCH_COPY.beforeStartDescription} />;
  if (hasSurvey) {
    const action = canEditSurvey(phase) ? <Button onClick={onOpenSurvey}>{MATCH_COPY.surveyEdit}</Button> : undefined;
    return <Notice icon="clipboard" title={title} description={MATCH_COPY.beforeStartDoneDescription} action={action} />;
  }
  if (!canSubmitSurvey(phase)) {
    return <Notice icon="clipboard" title={title} description={MATCH_COPY.surveyNotOpenDescription(monthDayLabel(period?.surveyStartDate ?? null))} />;
  }
  return (
    <Notice
      icon="clipboard"
      title={title}
      description={MATCH_COPY.beforeStartDescription}
      action={<Button onClick={onOpenSurvey}>{MATCH_COPY.surveyStart}</Button>}
    />
  );
}

function BlockNotice({ block, onRetry, onOpenSurvey }: { block: MatchingBlock; onRetry(): void; onOpenSurvey(): void }) {
  if (block === 'surveyRequired') {
    return (
      <Notice
        icon="clipboard"
        title={MATCH_COPY.surveyRequiredTitle}
        description={MATCH_COPY.surveyRequiredDescription}
        action={<Button onClick={onOpenSurvey}>{MATCH_COPY.surveyStart}</Button>}
      />
    );
  }
  if (block === 'notOpen') return <Notice icon="calendar-blank" title={MATCH_COPY.notOpenTitle} description={MATCH_COPY.notOpenDescription} />;
  return (
    <Notice
      tone="error"
      icon="users"
      title={MATCH_COPY.errorTitle}
      description={block === 'network' ? MATCH_COPY.networkDescription : MATCH_COPY.errorDescription}
      action={<Button variant="secondary" onClick={onRetry}>{MATCH_COPY.retry}</Button>}
    />
  );
}

// 매칭 탭 본문(v1.6 MC-01). 일정 단계로 설문 안내·매칭 화면·종료 안내를 나눈다(ADR 0014).
// 일정이 정해지지 않았으면 매칭 기간이 아닌 것으로 보고 안내만 보이며, 추천 목록·설문을 부르지 않는다.
export function MatchTabView({ userId, filter, onFilterChange, onOpenMate, onOpenSurvey, consentPanel = null, needsConsent = false, now }: MatchTabViewProps) {
  // 일정 단계·오늘의 추천·공개 기록·D-day·날짜 문구가 모두 이 시각 하나를 쓴다(자정·앱 복귀 때 새로 고침).
  const clock = useKstNow();
  const at = now ?? clock;
  const schedule = useMatchingPhase(at);
  const phase = schedule.status === 'ready' ? schedule.phase : null;
  const period = schedule.status === 'ready' ? schedule.period : null;
  const survey = useMySurvey(phase === 'beforeSurvey' || phase === 'survey');
  const recommendations = useRecommendations({ userId, filter, enabled: phase === 'matching', now: at });

  if (schedule.status === 'loading') return <Loading />;
  if (schedule.status === 'unset') return <Notice icon="calendar-blank" title={MATCH_COPY.notOpenTitle} />;
  if (schedule.status === 'error' || phase === null) {
    const network = schedule.status === 'error' && schedule.network;
    return (
      <Notice
        tone="error"
        icon="users"
        title={MATCH_COPY.errorTitle}
        description={network ? MATCH_COPY.networkDescription : MATCH_COPY.errorDescription}
        action={schedule.status === 'error' ? <Button variant="secondary" onClick={schedule.retry}>{MATCH_COPY.retry}</Button> : undefined}
      />
    );
  }
  if (phase === 'beforeSurvey' || phase === 'survey') {
    const hasSurvey = survey.isSuccess ? survey.data !== null : undefined;
    const loadError = survey.isError
      ? { network: isAppError(survey.error) && survey.error.kind === 'network', retry: () => void survey.refetch() }
      : undefined;
    return <SurveyGuide phase={phase} period={period} hasSurvey={hasSurvey} onOpenSurvey={onOpenSurvey} {...(loadError ? { loadError } : {})} />;
  }
  if (phase === 'ended') return <Notice icon="users" title={MATCH_COPY.endedTitle} description={MATCH_COPY.endedDescription} />;
  if (recommendations.isLoading) return <Loading />;
  if (recommendations.block === 'consentRequired' && consentPanel) return consentPanel;
  if (recommendations.block) {
    return <BlockNotice block={recommendations.block} onRetry={recommendations.refetch} onOpenSurvey={onOpenSurvey} />;
  }

  const dday = ddayLabel(period?.matchEndDate ?? null, at);
  const { today, all, revealedIds, reveal } = recommendations;
  return (
    <div className="flex flex-col gap-7">
      <section aria-labelledby="today-recommendations-title">
        {dday ? (
          <p className="m-0 mb-1 text-center text-title-3 font-semibold tracking-irum-tight text-primary-strong">
            {MATCH_COPY.deadlinePrefix} {dday}
          </p>
        ) : null}
        {/* 추천 대신 동의·인증 안내를 보일 때는 "도착했어요" 제목을 화면에서 숨긴다. */}
        <h2
          id="today-recommendations-title"
          className={today.length === 0 && needsConsent ? 'sr-only' : 'm-0 mb-4 text-center text-title-3 font-semibold tracking-irum-tight text-fg-strong'}
        >
          {today.length === 0 && needsConsent ? MATCH_COPY.todayTitle : MATCH_COPY.todayArrived(monthDayLabel(kstToday(at)) ?? '')}
        </h2>
        {today.length === 0 ? (
          // 확정한 상대가 있으면 동의가 없어도 목록은 온다. 그때는 추천 받기 대신 동의를 먼저 받는다.
          ((needsConsent ? consentPanel : null) ?? <TodayRequestCard />)
        ) : (
          <>
            <TodayRecommendations cards={today} revealedIds={revealedIds} onReveal={reveal} onOpen={onOpenMate} />
            <p className="m-0 mt-2.5 text-center text-caption text-fg-subtle">{MATCH_COPY.nextRecommendation}</p>
          </>
        )}
      </section>
      <RecommendationList cards={all} filter={filter} onFilterChange={onFilterChange} onOpen={onOpenMate} />
    </div>
  );
}
