import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';

import { paths } from '@app/router/paths';
import { useSignup } from '@features/auth';
import { findConsentItem, TermsChecklist, TermsSheet, useSignupAgreement } from '@features/terms';
import { Button, StepFormLayout } from '@shared/ui';

import { LOGIN_ERROR_PARAM } from './loginError';
import { useQueryOverlay } from '../useQueryOverlay';

const expiredLogin = { pathname: paths.login, search: `?${LOGIN_ERROR_PARAM}=signupExpired` };

// 신규 회원 가입(이슈 #160, ADR 0024). 소셜 로그인이 가입 필요라고 답하면 이 화면으로 온다.
// 만 14세 확인과 필수 약관 2개를 모두 체크해야 가입한다. 가입 전에는 계정도 로그인 상태도 없다.
// 가입하면 첫 화면('/')으로 보내 가입 단계 판정이 다음 화면(소개)을 정한다. 약관 시트는 ?doc=키로 연다.
// 임시 가입 토큰이 없으면(새로 고침·만료) 안내와 함께 로그인 화면으로 보낸다. 뒤로 가면 가입을 그만둔다.
export default function SignupPage() {
  const navigate = useNavigate();
  const signup = useSignup();
  // 처음 열 때만 본다. 가입에 성공하면 토큰을 지우므로, 그 뒤에 다시 보면 로그인 화면으로 잘못 보낸다.
  const [hadToken] = useState(signup.hasPendingSignup);
  const terms = useSignupAgreement({
    submit: async (consents) => {
      const result = await signup.signup(consents);
      void navigate(result.status === 'success' ? paths.entry : expiredLogin, { replace: true });
    },
  });
  const sheet = useQueryOverlay('doc');
  const openItem = findConsentItem(sheet.value);

  if (!hadToken) return <Navigate to={expiredLogin} replace />;

  return (
    <>
      <StepFormLayout
        onBack={() => {
          signup.cancel();
          void navigate(paths.login, { replace: true });
        }}
        backLabel="로그인으로 돌아가기"
        title={
          <>
            서비스 이용을 위해
            <br />
            약관에 동의해 주세요
          </>
        }
        description="만 14세 이상이고 필수 항목에 동의해야 가입할 수 있어요"
        footer={
          <div className="flex flex-col gap-2">
            {terms.error ? (
              <p role="alert" className="text-center text-caption font-medium text-coral-600">
                {terms.error.message}
              </p>
            ) : null}
            <Button
              size="lg"
              fullWidth
              disabled={!terms.canSubmit}
              loading={terms.isSubmitting}
              onClick={() => void terms.submit()}
            >
              동의하고 가입하기
            </Button>
          </div>
        }
      >
        <TermsChecklist
          items={terms.items}
          state={terms.state}
          allAgreed={terms.allAgreed}
          onToggleAll={terms.toggleAll}
          onToggle={terms.toggle}
          onView={sheet.open}
        />
      </StepFormLayout>
      <TermsSheet
        item={openItem}
        onClose={sheet.close}
        onAgree={(key) => {
          terms.agreeFromSheet(key);
          sheet.close();
        }}
      />
    </>
  );
}
