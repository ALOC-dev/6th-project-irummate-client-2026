import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';

import { paths } from '@app/router/paths';
import { MateProfileView, type ProfileTab, type RejectConfirm } from '@features/roommate';

import { PendingReviewGate } from '../PendingReviewGate';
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

  const search = (next: { tab: ProfileTab; confirm?: RejectConfirm }) => {
    const query: Record<string, string> = {};
    if (next.tab !== 'life') query.tab = next.tab;
    if (next.confirm) query.confirm = next.confirm;
    return query;
  };

  const hasOrigin = readHasOrigin(location.state, location.key);
  // 앱 안에서 들어왔으면 이전 화면, 주소로 바로 열었으면 매칭 탭.
  const back = () => {
    if (hasOrigin) void navigate(-1);
    else void navigate(paths.match, { replace: true });
  };

  return (
    <PendingReviewGate screenId="MC-02" name="메이트 프로필" feature="매칭" back>
      <main className="relative isolate min-h-dvh bg-surface-page">
        <h2 className="sr-only">MC-02 메이트 프로필</h2>
        <MateProfileView
          mateId={mateId}
          tab={tab}
          onTabChange={(next) => setParams(search({ tab: next }), { replace: true })}
          confirm={confirm}
          onOpenConfirm={(kind) => setParams(search({ tab, confirm: kind }))}
          onCloseConfirm={() => void navigate(-1)}
          onBack={back}
          onGoMatch={() => void navigate(paths.match, { replace: true })}
          // v1.6: 좋아요하면 프로필을 결과 화면으로 바꾼다(뒤로가면 매칭 탭).
          onLiked={() => void navigate(paths.matchResult(mateId), { replace: true, state: { hasOrigin } satisfies OriginState })}
          onRejected={(toast) => void navigate(paths.match, { replace: true, state: { toast } })}
        />
      </main>
    </PendingReviewGate>
  );
}
