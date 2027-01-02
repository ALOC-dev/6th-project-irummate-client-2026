import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

import { paths } from '@app/router/paths';
import { getServiceAccess, useSession } from '@features/auth';
import { useUnreadNotificationCount } from '@features/notification';
import { MatchTabView, RoommateIcon, roommateQueryKeys, type LikeFilter } from '@features/roommate';
import { FeatureConsentPanel, useFeatureConsents, type FeatureConsentType } from '@features/terms';
import { Button, EmptyState, IconButton, PageHeader, PullToRefresh, Toast } from '@shared/ui';

import { oneTimeToast } from '../oneTimeToast';
import { CertificationGate } from '../CertificationGate';

// 서버가 추천에 요구하는 동의(PrivacyConsentService.Eligibility.canRecommend)
const MATCH_CONSENTS: readonly FeatureConsentType[] = ['CERTIFICATION_COLLECTION', 'SURVEY_COLLECTION', 'MATCH_PROFILE_PROVISION'];

const FILTERS: readonly LikeFilter[] = ['all', 'likedMe', 'likedByMe'];

function readFilter(value: string | null): LikeFilter {
  return FILTERS.find((filter) => filter === value) ?? 'all';
}

// MC-01 매칭 탭. 필터는 주소의 ?filter=에 두어 뒤로가기·새로고침에도 남는다.
export default function MatchPage() {
  const navigate = useNavigate();
  const { user } = useSession();
  const access = getServiceAccess(user?.stage, 'matching');
  const unread = useUnreadNotificationCount();
  const queryClient = useQueryClient();
  const { states } = useFeatureConsents();
  // 상태를 읽지 못했으면(null) 동의가 빠졌는지 모른다. 서버가 동의 없음으로 막았을 때만 동의 화면이 다시 읽기를 안내한다.
  const needsConsent = states !== null && MATCH_CONSENTS.some((type) => !states[type].agreed);
  const [params, setParams] = useSearchParams();
  const filter = readFilter(params.get('filter'));
  // 설문을 마치고 돌아오면 설문 화면이 넘긴 안내를 한 번 띄운다. 주소 기록에 실어 보낸 것(state)과,
  // 쌓은 기록을 건너뛰어 돌아올 때(기록 뒤로 가기)는 state를 실을 수 없어 한 번 읽고 지워지는 값으로 받는다.
  const location = useLocation();
  const passed = (location.state as { toast?: unknown } | null)?.toast;
  const stateToast = typeof passed === 'string' ? passed : '';
  const [storedToast, setStoredToast] = useState('');
  useEffect(() => {
    const message = oneTimeToast.take();
    if (message) setStoredToast(message);
  }, []);
  const toast = stateToast || storedToast;

  const changeFilter = (next: LikeFilter) => {
    setParams(next === 'all' ? {} : { filter: next }, { replace: true });
  };
  const dismissToast = () => {
    setStoredToast('');
    if (stateToast) void navigate({ search: location.search }, { replace: true, state: null });
  };

  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: roommateQueryKeys.all }),
    unread.refetch(),
  ]);

  return (
    <CertificationGate screenId="MC-01" name="매칭">
      {/* 오늘의 추천 이전·다음 버튼이 좁은 화면 밖으로 나가도 가로 스크롤이 생기지 않게 자른다(clip은 스크롤 영역을 만들지 않음). */}
      <main className="relative isolate min-h-dvh overflow-x-clip pb-[var(--bottom-nav-clearance)]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] [background:var(--gradient-page)]" />
        <h2 className="sr-only">MC-01 매칭</h2>
        <PageHeader
          title={<img src="/brand/match-wordmark-blue.png" alt="매칭" className="block h-[var(--wordmark-height)] w-auto" />}
          actions={(
            <>
              <IconButton label="채팅" variant="ghost" size="sm" onClick={() => navigate(paths.chats)}>
                <RoommateIcon name="mail" className="size-[22px] text-fg-brand" />
              </IconButton>
              <IconButton label="알림" variant="ghost" size="sm" className="relative" onClick={() => navigate(paths.notifications)}>
                <RoommateIcon name="bell" className="size-[22px] text-fg-brand" />
                {(unread.data ?? 0) > 0 ? (
                  <span className="absolute right-[9px] top-[9px] size-2 rounded-pill bg-danger ring-2 ring-fg-on-brand">
                    <span className="sr-only">안 읽은 알림 있음</span>
                  </span>
                ) : null}
              </IconButton>
            </>
          )}
        />
        <PullToRefresh onRefresh={refresh}>
          <div className="mx-auto w-full max-w-[480px] px-5 pt-5">
            <MatchTabView
              userId={user?.id ?? ''}
              filter={filter}
              onFilterChange={changeFilter}
              onOpenMate={(mateId) => navigate(paths.mateProfile(mateId))}
              consentPanel={
                // 확정한 상대가 있어 들어온 미인증 회원: 확정 관계는 보이고, 추천 자리에는 인증 안내를 둔다.
                access !== 'open' ? (
                  <EmptyState
                    art="clipboard"
                    title={access === 'reviewing' ? '기숙사 인증을 확인하고 있어요' : '기숙사 인증이 필요해요'}
                    description="인증을 마치면 새로운 추천을 받을 수 있어요."
                    action={access === 'reviewing' ? undefined : (
                      <Button onClick={() => navigate(paths.onboarding.certification)}>기숙사 인증하기</Button>
                    )}
                  />
                ) : states === null || needsConsent ? (
                  <FeatureConsentPanel
                    types={MATCH_CONSENTS}
                    onAgreed={() => queryClient.resetQueries({ queryKey: roommateQueryKeys.recommendations() })}
                  />
                ) : null
              }
              needsConsent={needsConsent || access !== 'open'}
              onOpenSurvey={() => navigate(paths.survey, { state: { from: 'match' } })}
            />
          </div>
        </PullToRefresh>
        <Toast open={toast !== ''} position="above-nav" onDismiss={dismissToast}>
          {toast}
        </Toast>
      </main>
    </CertificationGate>
  );
}
