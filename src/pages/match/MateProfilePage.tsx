import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';

import { paths } from '@app/router/paths';
import { BlockSheet, useBlockUser } from '@features/block';
import { ReportDialog } from '@features/report';
import { MateProfileView, useForgetMate, type ProfileTab, type RejectConfirm } from '@features/roommate';

import { oneTimeToast } from '../oneTimeToast';
import { CertificationGate } from '../CertificationGate';
import { useBlockOverlay } from '../useBlockOverlay';
import { useReportOverlay } from '../useReportOverlay';
import { readHasOrigin, type OriginState } from './originState';

function readTab(value: string | null): ProfileTab {
  return value === 'intro' ? 'intro' : 'life';
}

function readConfirm(value: string | null): RejectConfirm | null {
  return value === 'exclude' || value === 'decline' ? value : null;
}

// MC-02 메이트 프로필. 탭은 ?tab=(기록을 쌓지 않음), 제외·거절 확인 시트는 ?confirm=(기록을 쌓아 뒤로가기로 닫힘).
export default function MateProfilePage() {
  const { mateId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const tab = readTab(params.get('tab'));
  const confirm = readConfirm(params.get('confirm'));
  const { openReport, dialogProps } = useReportOverlay();
  const { openBlock, sheetProps } = useBlockOverlay();
  const block = useBlockUser();
  const forgetMate = useForgetMate();

  const search = (next: { tab: ProfileTab; confirm?: RejectConfirm }) => {
    const query: Record<string, string> = {};
    if (next.tab !== 'life') query.tab = next.tab;
    if (next.confirm) query.confirm = next.confirm;
    return query;
  };

  // 신고·차단 확인창이 쌓은 기록에는 이 값이 없어, 열려 있는 동안은 열기 전 값을 쓴다.
  const overlayOpen = sheetProps.open || dialogProps.open;
  const currentOrigin = readHasOrigin(location.state, location.key);
  const [savedOrigin, setSavedOrigin] = useState(currentOrigin);
  if (!overlayOpen && savedOrigin !== currentOrigin) setSavedOrigin(currentOrigin);
  const hasOrigin = overlayOpen ? savedOrigin : currentOrigin;
  // 탭·시트로 주소를 바꿔도 앞 화면 유무가 남도록 state에 계속 싣는다.
  const originState: OriginState = { hasOrigin };

  // 거절 요청 중에 시트를 뒤로가기로 닫을 수 있어, 성공한 때의 시트 상태를 따로 둔다.
  const sheetOpen = useRef(false);
  useEffect(() => {
    sheetOpen.current = confirm !== null || overlayOpen;
  }, [confirm, overlayOpen]);

  // 매칭 탭에서 왔으면 시트·프로필 기록을 건너뛰어 돌아간다(뒤로가기로 프로필이 다시 열리지 않고, 필터도 남는다).
  // 기록 뒤로 가기는 state를 실을 수 없어 안내는 한 번 읽고 지워지는 값으로 넘긴다.
  const leave = (toast: string) => {
    if (!hasOrigin) {
      void navigate(paths.match, { replace: true, state: { toast } });
      return;
    }
    oneTimeToast.put(toast);
    void navigate(sheetOpen.current ? -2 : -1);
  };

  // 앱 안에서 들어왔으면 이전 화면, 주소로 바로 열었으면 매칭 탭.
  const back = () => {
    if (hasOrigin) void navigate(-1);
    else void navigate(paths.match, { replace: true });
  };

  return (
    <CertificationGate screenId="MC-02" name="메이트 프로필" back>
      <main className="relative isolate min-h-dvh bg-surface-page">
        <h2 className="sr-only">MC-02 메이트 프로필</h2>
        <MateProfileView
          mateId={mateId}
          tab={tab}
          onTabChange={(next) => setParams(search({ tab: next }), { replace: true, state: originState })}
          confirm={confirm}
          onOpenConfirm={(kind) => setParams(search({ tab, confirm: kind }), { state: originState })}
          onCloseConfirm={() => void navigate(-1)}
          onBack={back}
          onGoMatch={() => void navigate(paths.match, { replace: true })}
          // v1.6: 좋아요하면 프로필을 결과 화면으로 바꾼다(뒤로가면 매칭 탭).
          onLiked={() => void navigate(paths.matchResult(mateId), { replace: true, state: originState })}
          onRejected={leave}
          onBlock={(name) => openBlock({ userId: mateId, name }, { sourceType: 'MATCHING_PROFILE', sourceId: mateId })}
          onReport={(name) => openReport({ userId: mateId, sourceType: 'MATCHING_PROFILE', sourceId: mateId, preview: name })}
        />
        <ReportDialog
          {...dialogProps}
          onBlock={(target) => block.mutateAsync(target.userId)}
          onBlocked={() => {
            forgetMate(mateId);
            leave('신고하고 차단했어요');
          }}
        />
        <BlockSheet {...sheetProps} onBlocked={(target) => {
          forgetMate(mateId);
          leave(`${target.name ?? '이 사용자'} 님을 차단했어요`);
        }} />
      </main>
    </CertificationGate>
  );
}
