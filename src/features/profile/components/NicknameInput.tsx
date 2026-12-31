import { useId, useState } from 'react';

import { Icon } from '@shared/ui';

import { useBubbleStageFit } from '../hooks/useBubbleStageFit';
import { checkNickname, NICKNAME_MAX, type NicknameState } from '../model/nicknameSchema';

export interface NicknameInputProps {
  value: string;
  onChange(value: string): void;
  // 서버가 거절한 문구(중복 등). 있으면 규칙 검사보다 먼저 보인다.
  serverError?: string | null;
  disabled?: boolean;
  // 값이 늘어날 때마다 입력칸을 한 번 흔든다(보낼 수 없는데 완료를 누름).
  shakeCount?: number;
  onEnter?(): void;
}

const CHARACTER_SRC = '/brand/avatars/origin.webp';
const ASK = '반가워요!';
const CHEERS = ['좋은 이름이에요!', '마음에 들어요!', '부르기 쉬워요!'];
const RETRY = '음… 다시 볼까요?';

const SPEECH_TONE: Record<NicknameState, string> = {
  idle: 'text-fg-strong',
  composing: 'text-fg-strong',
  ok: 'text-fg-brand',
  error: 'text-danger',
};

const MESSAGE_TONE: Record<NicknameState, string> = {
  idle: 'text-fg-muted',
  composing: 'text-fg-muted',
  ok: 'text-fg-brand',
  error: 'text-danger',
};

// 닉네임 입력(ON-06): 아래 캐릭터(이루매)가 말하는 말풍선 안에 입력칸을 둔다.
// 말풍선 첫 줄은 이루매의 말이고 입력 결과에 따라 바뀐다. 아래 안내 문구와 같은 내용이라 스크린리더는 건너뛴다
// (안내 문구는 입력칸에 aria-describedby로 이어 둠).
export function NicknameInput({ value, onChange, serverError = null, disabled = false, shakeCount = 0, onEnter }: NicknameInputProps) {
  const id = useId();
  const check = checkNickname(value);
  const state: NicknameState = serverError ? 'error' : check.state;
  const message = serverError ?? check.message;
  const length = [...value.trim()].length;
  const [shakenAt, setShakenAt] = useState(0);
  const shaking = shakeCount > shakenAt;
  // 값이 바뀔 때마다 캐릭터를 한 번 튀긴다. 이전 값을 상태로 들고 있다가 렌더 중에 바뀐 걸 알아챈다.
  // 감싸는 div만 다시 그리지 않고 애니메이션 이름을 번갈아 바꿔 재생한다(다시 마운트하면 img의 float가 처음으로 튄다).
  const [hop, setHop] = useState({ value, count: 0, playing: false });
  if (hop.value !== value) setHop({ value, count: hop.count + 1, playing: true });
  const hopClass = hop.playing ? (hop.count % 2 ? 'animate-irum-hop' : 'animate-irum-hop-again') : '';
  const speech = state === 'ok' ? CHEERS[length % CHEERS.length] : state === 'error' ? RETRY : ASK;
  const { stageRef, bubbleRef, fit } = useBubbleStageFit<HTMLDivElement, HTMLDivElement>();
  // 키보드가 열리고 닫힐 때 위치와 이루매 크기가 미끄러지듯 바뀐다. 동작 줄이기 설정에서는 바로 바뀐다.
  const glide = (property: string) => (fit.animate ? `${property} duration-[var(--duration-base)] ease-irum-glide motion-reduce:transition-none` : '');

  return (
    // 남은 높이를 채우는 무대(StepFormLayout fillBody). 위쪽 여백으로 말풍선과 이루매를 가운데에 둔다.
    <div ref={stageRef} className={['flex min-h-0 flex-1 flex-col items-center', glide('transition-[padding-top]')].join(' ')} style={{ paddingTop: fit.top }}>
      {/* 말풍선. 꼬리는 같은 색의 돌린 사각형으로, 아래 이루매를 가리킨다. */}
      <div
        ref={bubbleRef}
        className={[
          'group/field relative w-full shrink-0 rounded-card bg-[var(--color-white)] px-5 pb-4 pt-5 shadow-md',
          shaking ? 'animate-irum-shake motion-reduce:animate-none' : '',
        ].join(' ')}
        onAnimationEnd={() => setShakenAt(shakeCount)}
      >
        <span aria-hidden="true" className="absolute -bottom-2 left-1/2 size-5 -translate-x-1/2 rotate-45 rounded-[4px] bg-[var(--color-white)]" />
        <p aria-hidden="true" className={['m-0 text-body font-semibold transition-colors', SPEECH_TONE[state]].join(' ')}>
          {speech}
        </p>
        <label htmlFor={id} className="sr-only">
          닉네임
        </label>
        <div
          className={[
            'relative mt-3 flex items-center gap-2 pb-[13px]',
            // 밑줄은 끝이 둥근 막대 두 개다(border는 끝을 둥글게 할 수 없음). before는 회색 바닥, after는 색이 채워지는 막대.
            "before:absolute before:inset-x-0 before:bottom-0 before:h-[3px] before:rounded-pill before:bg-border-subtle before:content-['']",
            // 색 막대는 왼쪽에서 오른쪽으로 채워진다(transform만 움직임).
            'after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:rounded-pill after:origin-left after:transition-transform after:duration-[var(--duration-slow)]',
            state === 'error' ? 'after:scale-x-100 after:bg-danger' : 'after:scale-x-0 after:bg-primary group-focus-within/field:after:scale-x-100',
          ].join(' ')}
        >
          <input
            id={id}
            value={value}
            maxLength={NICKNAME_MAX + 5}
            autoComplete="off"
            enterKeyHint="done"
            placeholder="닉네임"
            disabled={disabled}
            aria-invalid={state === 'error' || undefined}
            aria-describedby={`${id}-message`}
            className="min-w-0 flex-1 bg-transparent p-0 text-[24px] font-semibold tracking-irum-tight text-fg-strong caret-primary outline-none focus:shadow-none! placeholder:font-medium placeholder:text-fg-subtle disabled:opacity-60"
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
              event.preventDefault();
              onEnter?.();
            }}
          />
          <button
            type="button"
            aria-label="지우기"
            tabIndex={value ? 0 : -1}
            disabled={disabled}
            className={[
              'flex size-6 shrink-0 items-center justify-center rounded-pill bg-ink-300 text-fg-on-brand transition-opacity duration-[var(--duration-fast)] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
              value ? 'opacity-100' : 'pointer-events-none opacity-0',
            ].join(' ')}
            onClick={() => onChange('')}
          >
            <Icon name="x" className="size-3" />
          </button>
          {/* 이루매가 부르는 말투. 입력값에는 들어가지 않는다. */}
          <span aria-hidden="true" className="shrink-0 text-[24px] font-semibold tracking-irum-tight text-fg-muted">
            님
          </span>
        </div>
        <div className="mt-2 flex min-h-5 justify-between gap-3 text-caption">
          <span id={`${id}-message`} role={state === 'error' ? 'alert' : undefined} className={['transition-colors', MESSAGE_TONE[state]].join(' ')}>
            {message}
          </span>
          <span className="shrink-0 text-fg-muted tabular-nums">
            <b className="font-semibold text-fg-strong">{length}</b>/{NICKNAME_MAX}
          </span>
        </div>
      </div>

      <div
        aria-hidden="true"
        className={['relative shrink-0', fit.characterWidth ? 'mt-5 opacity-100' : 'mt-0 opacity-0', glide('transition-[width,margin-top,opacity]')].join(' ')}
        style={{ width: fit.characterWidth }}
      >
        {/* float(img)와 hop(감싸는 div)을 다른 요소에 두어 transform이 겹치지 않게 한다. */}
        <div
          className={['relative z-[1]', hopClass, 'motion-reduce:animate-none'].join(' ')}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setHop((current) => ({ ...current, playing: false }));
          }}
        >
          <img
            src={CHARACTER_SRC}
            alt=""
            width={128}
            height={126}
            draggable={false}
            className="block h-auto w-full select-none animate-irum-float motion-reduce:animate-none"
          />
        </div>
        <span aria-hidden="true" className="mx-auto -mt-3 block h-5 w-[86%] rounded-[50%] bg-ink-900/10 blur-[4px]" />
      </div>
    </div>
  );
}
