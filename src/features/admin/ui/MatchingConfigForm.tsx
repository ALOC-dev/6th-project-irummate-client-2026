import { useState, type FormEvent } from 'react';

import { Button, GlassCard, TextField } from '@shared/ui';

import type { AdminMatchingConfig } from '../api/adminMatchingConfigApi';
import {
  MATCHING_CONFIG_FIELDS,
  isSameMatchingConfig,
  matchingConfigErrors,
} from '../model/adminMatchingConfigForm';

export interface MatchingConfigFormProps {
  // 지금 일정. 아직 정하지 않았으면 빈 값
  initial: AdminMatchingConfig;
  disabled: boolean;
  // 입력 검사를 통과한 값만 넘긴다. 저장 전 확인은 부르는 쪽이 한다.
  onSubmit(config: AdminMatchingConfig): void;
}

// AD-07 설문·매칭 일정 입력. 한국 시간 분 단위 3개. 저장을 한 번 누른 뒤부터 칸마다 오류를 보여 준다.
// 서버 값이 바뀌면(저장 뒤 다시 읽음) 처음 값으로 다시 시작하도록 부르는 쪽에서 key를 준다.
export function MatchingConfigForm({ initial, disabled, onSubmit }: MatchingConfigFormProps) {
  const [config, setConfig] = useState(initial);
  const [touched, setTouched] = useState(false);
  const errors = touched ? matchingConfigErrors(config) : {};
  const unchanged = isSameMatchingConfig(config, initial);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (Object.keys(matchingConfigErrors(config)).length > 0) return;
    onSubmit(config);
  };

  return (
    <GlassCard>
      <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
        {MATCHING_CONFIG_FIELDS.map(({ name, label }) => (
          <TextField
            key={name}
            label={label}
            type="datetime-local"
            step={60}
            value={config[name]}
            errorMessage={errors[name]}
            disabled={disabled}
            onChange={(event) => setConfig((current) => ({ ...current, [name]: event.target.value }))}
          />
        ))}
        <p className="m-0 text-caption text-fg-muted">
          한국 시간 기준이에요. 설문 시작 ≤ 매칭 시작 &lt; 매칭 종료 순서여야 해요.
        </p>
        <Button type="submit" variant="primary" size="lg" fullWidth disabled={disabled || unchanged}>
          저장하기
        </Button>
      </form>
    </GlassCard>
  );
}
