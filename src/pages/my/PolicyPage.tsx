import { Navigate, useParams } from 'react-router';

import { paths } from '@app/router/paths';
import { findPublicPolicy, PolicyDocument } from '@features/terms';
import { useGoBack } from '@shared/lib';
import { IconButton, PageHeader } from '@shared/ui';

// MY-03 약관 전문(이용약관·개인정보 처리방침·운영정책). 문서는 앱 안에 둔다(ADR 0010 결정 6).
// 모르는 키로 열리면 MY로 돌려보낸다.
export default function PolicyPage() {
  const { policyKey } = useParams();
  const doc = findPublicPolicy(policyKey);
  const goBack = useGoBack(paths.my);

  if (!doc) return <Navigate to={paths.my} replace />;

  return (
    <main className="min-h-dvh break-keep pb-[calc(2rem+var(--safe-area-bottom))]">
      <PageHeader
        title={doc.title}
        titleSize="compact"
        align="center"
        leading={
          <IconButton label="뒤로" variant="glass" size="sm" onClick={goBack}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5.5 text-fg-strong" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </IconButton>
        }
      />
      <article className="mx-auto w-full max-w-[480px] px-5 pt-5">
        <PolicyDocument doc={doc} />
      </article>
    </main>
  );
}
