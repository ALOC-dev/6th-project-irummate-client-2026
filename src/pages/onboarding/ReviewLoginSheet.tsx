import { useState, type FormEvent } from 'react';

import { useReviewLogin } from '@features/auth';
import { toAppError } from '@shared/api';
import { BottomSheet, Button, TextField } from '@shared/ui';

import { loginErrorMessage } from './loginError';

interface ReviewLoginFormProps {
  onSuccess: () => void;
}

function failureMessage(caught: unknown): string {
  const error = toAppError(caught);
  if (error.status === 401) return '아이디 또는 비밀번호를 확인해 주세요';
  if (error.status === 429) return '잠시 후 다시 시도해 주세요';
  if (error.kind === 'network') return '네트워크 연결을 확인해 주세요';
  return loginErrorMessage('failed') ?? '';
}

function ReviewLoginForm({ onSuccess }: ReviewLoginFormProps) {
  const { login, isLoggingIn } = useReviewLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    login({ email: email.trim(), password })
      .then((user) => {
        if (user) onSuccess();
      })
      .catch((caught: unknown) => setError(failureMessage(caught)));
  };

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
      {error ? (
        <p role="alert" className="text-body-sm break-keep text-danger">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" fullWidth loading={isLoggingIn} loadingLabel="로그인 중" disabled={!email.trim() || !password} className="mt-2">
        로그인
      </Button>
    </form>
  );
}

interface ReviewLoginSheetProps extends ReviewLoginFormProps {
  open: boolean;
  onClose: () => void;
}

// 스토어 심사관이 쓰는 로그인. 시트를 닫으면 입력한 값도 사라진다.
export function ReviewLoginSheet({ open, onClose, onSuccess }: ReviewLoginSheetProps) {
  return (
    <BottomSheet open={open} title="심사용 계정 로그인" description="앱 심사를 위한 전용 계정으로 로그인해요" onClose={onClose}>
      <ReviewLoginForm onSuccess={onSuccess} />
    </BottomSheet>
  );
}
