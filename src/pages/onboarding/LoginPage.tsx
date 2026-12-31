import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { paths } from '@app/router/paths';
import { AppleLoginButton, canUseAppleLogin, KakaoLoginButton, useAppleLogin, useKakaoLogin } from '@features/auth';
import { Toast } from '@shared/ui';

import { loginErrorMessage } from './loginError';

// ON-01 로그인. 카카오 콜백이 실패하면 주소의 오류 표시(?error=이유)를 읽어 토스트로 알리고, 표시는 바로 지운다.
// 버튼은 카카오 위, Apple 아래다. Apple 버튼은 iOS 앱에서만 보인다.
// Apple 로그인이 끝나면 카카오 콜백과 같이 첫 화면('/')으로 보내 가입 단계 판정이 다음 화면을 정한다. 취소하면 안내하지 않는다.
export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, isStarting } = useKakaoLogin();
  const apple = useAppleLogin();
  const [message, setMessage] = useState<string | null>(() => loginErrorMessage(searchParams.get('error')));
  const [showApple] = useState(canUseAppleLogin);

  const start = () => {
    login().catch(() => setMessage(loginErrorMessage('start')));
  };

  const startApple = () => {
    apple
      .login()
      .then((result) => {
        if (result.status === 'success') void navigate(paths.entry, { replace: true });
      })
      .catch(() => setMessage(loginErrorMessage('failed')));
  };

  return (
    <div className="relative mx-auto flex h-dvh w-full max-w-[480px] flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-7 pt-[calc(64px+var(--safe-area-top))] pb-[calc(28px+var(--safe-area-bottom))]">
        {/* 위에서부터 캐릭터 → 워드마크 → 소개 문구. 셋 모두 가로 가운데에 두고, 버튼 위 남는 공간의 세로 가운데에 묶어 둔다. */}
        <div className="flex flex-1 flex-col items-center justify-center py-5 text-center">
          <img
            src="/brand/irumae.webp"
            alt="이룸매이트 캐릭터"
            className="block h-auto w-[194px] origin-bottom animate-irum-jump drop-shadow-[var(--shadow-lg)] motion-reduce:animate-none"
          />
          <img src="/brand/irummate-wordmark-blue.png" alt="이룸매이트" className="mt-6 block h-auto w-full max-w-[243px]" />
          {/* 화면 제목은 회색 소개 문구 하나다. 글자 크기는 13.86px. */}
          <h1 className="mt-4 text-[13.86px] leading-4.5 font-medium tracking-irum-tight break-keep text-fg-muted">
            서울시립대 학생들의 생활을 돕는 통합 매칭 서비스
          </h1>
        </div>
        {/* 버튼 칸만 좌우 여백을 12px씩 덜 써서 버튼을 조금 넓힌다(최대 368px, 비율 유지).
            버튼 사이 12px: Apple 규정의 바깥 여백(버튼 높이의 1/10, 약 5px)보다 넉넉하게 둔다. */}
        <div className="-mx-3 flex flex-col items-center">
          <div className="flex w-full max-w-[368px] flex-col gap-3">
            <KakaoLoginButton loading={isStarting} onClick={start} />
            {showApple ? <AppleLoginButton loading={apple.isLoggingIn} onClick={startApple} /> : null}
          </div>
        </div>
      </div>
      <Toast
        open={message !== null}
        onDismiss={() => {
          setMessage(null);
          if (searchParams.has('error')) void navigate(paths.login, { replace: true });
        }}
      >
        {message}
      </Toast>
    </div>
  );
}
