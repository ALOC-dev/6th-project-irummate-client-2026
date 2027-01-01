import { Navigate, useLocation, useParams } from 'react-router';

import { paths } from '@app/router/paths';
import { findPublicPolicy, PolicyDocument } from '@features/terms';
import { useGoBack } from '@shared/lib';
import { Icon, IconButton, PageHeader } from '@shared/ui';

import { anchorFromHash, useScrollToAnchor } from '../useScrollToAnchor';

// MY-03 약관 전문(이용약관·개인정보 처리방침·운영정책). 문서는 앱 안에 둔다(ADR 0010 결정 6).
// 주소에 #책갈피가 있으면(알림 안내의 #device-push) 그 위치로 내려간다.
// 모르는 키로 열리면 MY로 돌려보낸다.
export default function PolicyPage() {
  const { policyKey } = useParams();
  const doc = findPublicPolicy(policyKey);
  const goBack = useGoBack(paths.my);
  useScrollToAnchor(anchorFromHash(useLocation().hash));

  if (!doc) return <Navigate to={paths.my} replace />;

  return (
    <main className="min-h-dvh break-keep pb-[calc(2rem+var(--safe-area-bottom))]">
      <PageHeader
        title={doc.title}
        titleSize="compact"
        align="center"
        leading={
          <IconButton label="뒤로" variant="glass" size="sm" onClick={goBack}>
            <Icon name="caret-left" className="size-5.5 text-fg-strong" />
          </IconButton>
        }
      />
      <article className="mx-auto w-full max-w-[480px] px-5 pt-5">
        <PolicyDocument doc={doc} />
      </article>
    </main>
  );
}
