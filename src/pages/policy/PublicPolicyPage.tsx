import { useEffect } from 'react';
import { useLocation } from 'react-router';

import { paths } from '@app/router/paths';
import { PolicyDocument, PUBLIC_POLICIES, type PublicPolicyKey } from '@features/terms';
import { useGoBack } from '@shared/lib';
import { Icon, IconButton, PageHeader } from '@shared/ui';

export interface PublicPolicyPageProps {
  policyKey: Extract<PublicPolicyKey, 'tos' | 'privacy'>;
}

// 공개 약관 주소(/terms, /privacy). 로그인 없이 외부 브라우저에서 바로 열린다(앱 심사·구글 플레이 계정 삭제 주소).
// 주소에 #책갈피가 있으면(/privacy#delete-account) 본문을 그린 뒤 그 위치로 내려간다.
// 앱 안에서 들어왔으면 뒤로가기로 돌아가고, 바로 열었으면 첫 화면으로 간다.
export function PublicPolicyPage({ policyKey }: PublicPolicyPageProps) {
  const doc = PUBLIC_POLICIES[policyKey];
  const { hash } = useLocation();
  const goBack = useGoBack(paths.entry);

  useEffect(() => {
    if (!hash) return;
    document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  }, [hash]);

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
      <article className="mx-auto w-full max-w-[720px] px-5 pt-5">
        <PolicyDocument doc={doc} />
      </article>
    </main>
  );
}

export function TermsOfServicePage() {
  return <PublicPolicyPage policyKey="tos" />;
}

export function PrivacyPolicyPage() {
  return <PublicPolicyPage policyKey="privacy" />;
}
