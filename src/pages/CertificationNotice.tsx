import { useNavigate } from 'react-router';

import { paths } from '@app/router/paths';
import type { ServiceAccess } from '@features/auth';
import { ChatIcon } from '@features/chat';
import { useGoBack } from '@shared/lib';
import { Button, IconButton, PageHeader } from '@shared/ui';

import { CertificationArt } from './CertificationArt';
import { ReviewStatus } from './ReviewStatus';

export interface CertificationNoticeProps {
  /** 화면 ID와 이름. 안내를 띄워도 숨은 제목은 원래 화면 것을 둔다(라우트 테스트가 이 제목을 찾는다). */
  screenId: string;
  name: string;
  /** 막는 기능 이름. 머리글 제목과 안내 문구에 쓴다. */
  feature: '매칭' | '매칭 채팅';
  access: Exclude<ServiceAccess, 'open'>;
  /** 탭 화면이 아니면 뒤로 버튼을 두고, 하단 탭 대신 기기 아래 여백만 둔다. */
  back?: boolean;
  /** 주소로 바로 열어 앞 화면이 없을 때 뒤로 버튼이 갈 곳 */
  backFallback?: string;
}

// 인증이 필요한 기능을 열었을 때 원래 화면 대신 띄우는 안내.
// 심사 중이면 진행 상태를, 인증하지 않았으면(건너뜀·반려·만료) 인증하기 버튼을 보인다.
export function CertificationNotice({ screenId, name, feature, access, back = false, backFallback = paths.home }: CertificationNoticeProps) {
  const navigate = useNavigate();
  const goBack = useGoBack(backFallback);
  const reviewing = access === 'reviewing';

  return (
    <main className={[
      'relative isolate flex min-h-dvh flex-col',
      back ? 'pb-[var(--safe-area-bottom)]' : 'pb-[var(--bottom-nav-clearance)]',
    ].join(' ')}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] [background:var(--gradient-page)]" />
      <h2 className="sr-only">
        {screenId} {name}
      </h2>
      <PageHeader
        // 매칭 탭은 MY·매이트 탭처럼 워드마크 이미지를 쓴다. 매칭 채팅은 글자 제목 그대로 둔다.
        title={feature === '매칭'
          ? <img src="/brand/match-wordmark-blue.png" alt="매칭" className="block h-[var(--wordmark-height)] w-auto" />
          : feature}
        titleSize="page"
        leading={back ? (
          <IconButton label="뒤로" variant="ghost" size="sm" onClick={goBack}>
            <ChatIcon name="arrow-left" className="size-6 text-fg-strong" />
          </IconButton>
        ) : undefined}
      />
      <div className={['mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-between gap-8 px-5 pb-6', reviewing ? 'pt-10' : ''].join(' ')}>
        {/* 인증 전 안내는 그림과 글을 머리글과 버튼 사이 가운데에 둔다. 그림 위쪽 빈 자리(40px)의 절반만큼 올려 눈에 보이는 가운데를 맞춘다. */}
        <section
          aria-labelledby="certification-notice-title"
          className={['flex flex-col items-center text-center', reviewing ? '' : 'my-auto -translate-y-5'].join(' ')}
        >
          {reviewing ? (
            <img
              src="/brand/irumae.webp"
              alt=""
              width={104}
              height={104}
              className="block size-[104px] object-contain drop-shadow-[0_12px_20px_var(--color-primary-soft-hover)]"
            />
          ) : <CertificationArt />}
          <h3
            id="certification-notice-title"
            className={['m-0 font-extrabold tracking-irum-tight text-fg-strong', reviewing ? 'mt-4 text-title-1' : 'mt-5 text-title-2'].join(' ')}
          >
            {reviewing ? '기숙사 인증을 확인하고 있어요' : '기숙사 인증이 필요해요'}
          </h3>
          <p className={['m-0 break-keep text-fg-muted', reviewing ? 'mt-2 text-body' : 'mt-1.5 text-body-sm'].join(' ')}>
            {reviewing ? `인증이 끝나면 바로 ${feature}을 시작할 수 있어요.` : `인증을 마치면 ${feature}을 이용할 수 있어요.`}
          </p>
          {reviewing ? <ReviewStatus /> : null}
        </section>
        {reviewing ? (
          <Button size="lg" fullWidth onClick={() => navigate(paths.home)}>홈으로</Button>
        ) : (
          // 누를 때 줄어드는 효과를 막지 않게 움직임은 버튼 바깥에 준다.
          <div className="cert-cta">
            <Button size="lg" fullWidth onClick={() => navigate(paths.onboarding.certification)}>기숙사 인증하기</Button>
          </div>
        )}
      </div>
    </main>
  );
}
