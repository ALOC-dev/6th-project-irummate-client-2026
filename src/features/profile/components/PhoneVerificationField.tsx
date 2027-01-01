import { useId, useState } from 'react';

import { Button, Icon, TextField } from '@shared/ui';

import type { PhoneVerification } from '../hooks/usePhoneVerification';
import { formatPhoneNumber } from '../model/inputFormatters';
import {
  formatRemainingTime,
  PHONE_VERIFICATION_MESSAGES as M,
  type PhoneVerificationChallenge,
  type PhoneVerificationMessage,
} from '../model/phoneVerification';

export interface PhoneVerificationFieldProps {
  phoneNumber: string;
  onPhoneNumberChange(next: string): void;
  verification: PhoneVerification;
  // 입력 규칙·서버 저장 오류(basicInfo 오류). 인증 문구보다 먼저 보인다.
  errorMessage?: string;
  disabled?: boolean;
}

const TONE_CLASS: Record<PhoneVerificationMessage['tone'], string> = {
  error: 'text-danger',
  success: 'text-success',
  info: 'text-fg-body',
};

function Message({ id, message }: { id?: string; message: PhoneVerificationMessage }) {
  return (
    <p
      id={id}
      role={message.tone === 'error' ? 'alert' : 'status'}
      className={['mt-2 text-caption', TONE_CLASS[message.tone]].join(' ')}
    >
      {message.remainingChecks ? <span className="font-medium text-danger">{message.remainingChecks} </span> : null}
      {message.text}
    </p>
  );
}

// 받는 번호·본문 한 줄과 복사 버튼. 문자 앱을 열 수 없는 기기(iPad·PC)에서는 이것을 보고 직접 보낸다.
function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <dt className="w-16 shrink-0 text-caption text-fg-muted">{label}</dt>
      <dd className="min-w-0 flex-1 break-all text-body-sm font-semibold text-fg-strong">{value}</dd>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="shrink-0"
        aria-label={`${label} 복사`}
        onClick={() => {
          void navigator.clipboard?.writeText(value).then(
            () => setCopied(true),
            () => setCopied(false),
          );
        }}
      >
        {copied ? '복사됨' : '복사'}
      </Button>
    </div>
  );
}

interface SmsGuideCardProps {
  challenge: PhoneVerificationChallenge;
  remainingSeconds: number;
  canConfirm: boolean;
  confirming: boolean;
  guideMessage: PhoneVerificationMessage | null;
  disabled: boolean;
  onSendSms(): void;
  onConfirm(): void;
}

// 인증 문자 안내 카드. 평소에는 버튼 두 개만 보이고, 받는 번호·보낼 내용은 접어 둔다.
// 문자 앱이 열리지 않거나 본문이 채워지지 않는 기기에서는 펼쳐서 직접 복사해 보낸다(서버 문서의 안내).
function SmsGuideCard({
  challenge,
  remainingSeconds,
  canConfirm,
  confirming,
  guideMessage,
  disabled,
  onSendSms,
  onConfirm,
}: SmsGuideCardProps) {
  const timerId = useId();
  const detailsId = useId();
  const [showDetails, setShowDetails] = useState(false);
  return (
    <section
      aria-label="인증 문자 보내기"
      aria-describedby={timerId}
      className="mt-3 flex flex-col gap-2 rounded-control bg-glass-input p-3 ring-1 ring-inset ring-glass-edge"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-caption font-semibold text-fg-strong">{M.guide}</p>
        <span aria-hidden="true" className="shrink-0 text-caption font-semibold tabular-nums text-danger">
          {formatRemainingTime(remainingSeconds)}
        </span>
        <span id={timerId} className="sr-only">
          남은 시간 {Math.floor(remainingSeconds / 60)}분 {remainingSeconds % 60}초
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="secondary" size="sm" disabled={disabled} onClick={onSendSms}>
          문자 보내기
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={disabled || !canConfirm}
          loading={confirming}
          loadingLabel="인증 확인 중"
          onClick={onConfirm}
        >
          인증 확인
        </Button>
      </div>
      {guideMessage ? <Message message={guideMessage} /> : null}
      <button
        type="button"
        aria-expanded={showDetails}
        aria-controls={detailsId}
        className="flex items-center gap-1 self-start text-caption text-fg-muted"
        onClick={() => setShowDetails((open) => !open)}
      >
        수신 번호, 보낼 내용 확인하기
        <Icon name="caret-down" className={['size-4', showDetails ? 'rotate-180' : ''].join(' ')} />
      </button>
      {showDetails ? (
        <div id={detailsId} className="flex flex-col gap-1">
          <dl className="flex flex-col">
            <CopyRow label="수신 번호" value={challenge.recipient} />
            <CopyRow label="보낼 내용" value={challenge.messageBody} />
          </dl>
          <p className="text-caption text-fg-muted">{M.keepBody}</p>
        </div>
      ) : null}
    </section>
  );
}

// 전화번호 + 문자 인증(OCTOMO). 사용자가 자기 휴대폰에서 서버가 준 번호로 서버가 준 본문을 보내면 서버가 확인한다.
// 인증번호 입력칸은 없다. "문자로 인증"을 누르면 문자 앱이 열리고, 돌아오면 안내 카드에서 "인증 확인"을 누른다.
// 카드가 열린 동안 "문자로 인증"은 꺼 두고, 문자 앱은 카드의 "문자 보내기"로 다시 연다.
// 인증 버튼은 입력칸 옆에 따로 둔다(TextField의 trailing은 누를 수 없는 장식 자리다).
export function PhoneVerificationField({
  phoneNumber,
  onPhoneNumberChange,
  verification,
  errorMessage,
  disabled = false,
}: PhoneVerificationFieldProps) {
  const phoneMessageId = useId();
  const phoneHelperId = useId();
  const { view, start, openSms, confirm } = verification;

  const phoneMessage: PhoneVerificationMessage | null = errorMessage
    ? { tone: 'error', text: errorMessage }
    : view.phoneMessage;
  const { challenge, remainingSeconds } = view;

  return (
    <div className="flex flex-col">
      <div className="flex items-end gap-2">
        <TextField
          label="전화번호"
          placeholder="010-0000-0000"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          enterKeyHint="next"
          maxLength={13}
          value={phoneNumber}
          disabled={disabled}
          containerClassName="min-w-0 flex-1"
          aria-invalid={phoneMessage?.tone === 'error' ? true : undefined}
          aria-describedby={phoneMessage ? phoneMessageId : phoneHelperId}
          onChange={(event) => onPhoneNumberChange(formatPhoneNumber(event.target.value))}
        />
        <Button
          type="button"
          variant="secondary"
          className="shrink-0"
          disabled={disabled || !view.canStart}
          loading={view.step === 'starting'}
          loadingLabel="인증 요청 중"
          onClick={() => void start()}
        >
          {view.startLabel}
        </Button>
      </div>
      {/* 안내·결과 문구는 입력칸 묶음 밖에 둔다. 안에 두면 묶음이 길어져 옆 버튼이 입력칸보다 아래로 내려간다. */}
      {phoneMessage ? (
        <Message id={phoneMessageId} message={phoneMessage} />
      ) : (
        <p id={phoneHelperId} className="mt-2 text-caption text-fg-muted">
          숫자만 입력해 주세요
        </p>
      )}

      {challenge && remainingSeconds !== null ? (
        <SmsGuideCard
          challenge={challenge}
          remainingSeconds={remainingSeconds}
          canConfirm={view.canConfirm}
          confirming={view.step === 'confirming'}
          guideMessage={view.guideMessage}
          disabled={disabled}
          onSendSms={openSms}
          onConfirm={() => void confirm()}
        />
      ) : null}
    </div>
  );
}
