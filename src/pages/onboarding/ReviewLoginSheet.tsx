import { useState, type FormEvent } from 'react';

import type { AppError } from '@shared/api';
import { BottomSheet, Button, TextField } from '@shared/ui';

import { loginErrorMessage } from './loginError';
import { LOGIN_STALLED_MESSAGE } from './loginRecovery';

export interface ReviewLoginCredentials {
  email: string;
  password: string;
}

interface ReviewLoginFormProps {
  onSubmit: (credentials: ReviewLoginCredentials) => void;
  onAbandon: () => void;
  isLoggingIn: boolean;
  stalled: boolean;
  error: AppError | null;
}

function failureMessage(error: AppError): string {
  if (error.status === 401) return '아이디 또는 비밀번호를 확인해 주세요';
  if (error.status === 429) return '잠시 후 다시 시도해 주세요';
  if (error.kind === 'network') return '네트워크 연결을 확인해 주세요';
  return loginErrorMessage('failed') ?? '';
}

// 입력값은 이 폼에만 둔다. 시트를 열 때마다 새로 만들어 이전 값이 남지 않는다. 비밀번호를 위로 올리지 않는다.
// 진행 상태와 실패는 로그인 화면이 들고 있어, 시트를 닫았다 다시 열어도 같은 요청의 결과가 지금 열린 폼에 나온다.
function ReviewLoginForm({ onSubmit, onAbandon, isLoggingIn, stalled, error }: ReviewLoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isLoggingIn) return;
    // 성공하면 로그인 화면이 시트를 닫고 가드가 다음 화면을 정한다.
    onSubmit({ email: email.trim(), password });
  };

  const waitingTooLong = isLoggingIn && stalled;
  const alert = error ? failureMessage(error) : waitingTooLong ? LOGIN_STALLED_MESSAGE : null;

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 pb-[var(--safe-area-bottom)]">
      <TextField
        label="아이디"
        name="username"
        inputMode="email"
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={80}
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <TextField
        label="비밀번호"
        name="password"
        type="password"
        autoComplete="current-password"
        maxLength={72}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      {alert ? (
        <p role="alert" className="text-body-sm break-keep text-danger">
          {alert}
        </p>
      ) : null}
      <Button type="submit" size="lg" fullWidth loading={isLoggingIn} loadingLabel="로그인 중" disabled={!email.trim() || !password} className="mt-2">
        로그인
      </Button>
      {waitingTooLong ? (
        <Button type="button" variant="secondary" size="lg" fullWidth onClick={onAbandon}>
          요청 취소
        </Button>
      ) : null}
    </form>
  );
}

interface ReviewLoginSheetProps extends ReviewLoginFormProps {
  open: boolean;
  onClose: () => void;
}

// 스토어 심사관이 쓰는 로그인.
// 시트는 닫히는 동안에도 잠시 그려져 있어(닫힘 애니메이션), 그 사이에 다시 열면 폼이 그대로 남는다.
// 그래서 열릴 때마다 폼의 key를 바꿔 입력값을 새로 만든다. 공통 BottomSheet는 바꾸지 않는다.
export function ReviewLoginSheet({ open, onClose, ...form }: ReviewLoginSheetProps) {
  const [openCount, setOpenCount] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOpenCount((count) => count + 1);
  }

  return (
    <BottomSheet open={open} title="심사용 계정 로그인" description="앱 심사를 위한 전용 계정으로 로그인해요" onClose={onClose}>
      <ReviewLoginForm key={openCount} {...form} />
    </BottomSheet>
  );
}
