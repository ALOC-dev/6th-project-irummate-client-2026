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
        <img src="/brand/irummate-wordmark-blue.png" alt="이룸매이트" className="block h-auto w-full max-w-[300px] self-start" />
        <h1 className="mt-9 text-[30px] leading-10 font-bold tracking-irum-tight break-keep text-fg-strong">
          나와 결이 맞는
          <br />
          룸메이트를 찾는
          <br />
          가장 쉬운 방법
        </h1>
        <p className="mt-3.5 text-body leading-5.5 text-fg-muted">기숙사생만을 위한 룸메이트 매칭 서비스</p>
        <div className="flex flex-1 items-center justify-center py-5">
          <img
            src="/brand/irumae.webp"
            alt="이룸매이트 캐릭터"
            className="block h-auto w-[212px] drop-shadow-[var(--shadow-lg)]"
          />
        </div>
        <div className="flex flex-col items-center gap-3.5">
          {/* 버튼 사이 12px: Apple 규정의 바깥 여백(버튼 높이의 1/10, 약 4.6px)보다 넉넉하게 둔다. */}
          <div className="flex w-full max-w-[336px] flex-col gap-3">
            <KakaoLoginButton loading={isStarting} onClick={start} />
            {showApple ? <AppleLoginButton loading={apple.isLoggingIn} onClick={startApple} /> : null}
          </div>
          <span className="text-caption text-fg-subtle">기숙사 합격생 인증 후 이용할 수 있어요</span>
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
