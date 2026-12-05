import { useId, useState } from 'react';

import { Icon } from '@shared/ui';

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
const CHEERS = ['좋은 이름이에요!', '마음에 들어요!', '부르기 쉬워요!'];

const LABEL_TONE: Record<NicknameState, string> = {
  idle: 'text-fg-muted group-focus-within/field:text-fg-brand',
  composing: 'text-fg-muted group-focus-within/field:text-fg-brand',
  ok: 'text-fg-muted group-focus-within/field:text-fg-brand',
  error: 'text-danger',
};

const MESSAGE_TONE: Record<NicknameState, string> = {
  idle: 'text-fg-muted',
  composing: 'text-fg-muted',
  ok: 'text-fg-brand',
  error: 'text-danger',
};

// 닉네임 입력(ON-06): 큰 밑줄 입력칸과 아래 캐릭터. 캐릭터는 입력 결과에 말풍선으로 반응한다.
// 말풍선은 아래 문구와 같은 내용이라 스크린리더는 건너뛴다(문구는 입력칸에 aria-describedby로 이어 둠).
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
  const bubble = state === 'ok' ? CHEERS[length % CHEERS.length] : state === 'error' ? '음… 다시 볼까요?' : null;

  return (
    // 남는 높이를 채워 캐릭터가 화면 아래(다음 버튼 위)에 오게 한다.
    // 20rem은 위쪽 진행 막대·제목·설명과 아래 버튼이 차지하는 높이다. 화면이 낮거나 키보드가 열리면 내용 높이만큼만 쓴다.
    <div className="flex min-h-[calc(100dvh-20rem)] flex-col">
      <div
        className={['group/field mt-6', shaking ? 'animate-irum-shake motion-reduce:animate-none' : ''].join(' ')}
        onAnimationEnd={() => setShakenAt(shakeCount)}
      >
        <label htmlFor={id} className={['block text-caption font-semibold transition-colors', LABEL_TONE[state]].join(' ')}>
          닉네임
        </label>
        <div
          className={[
            'relative flex items-center gap-2 border-b-2 border-border-subtle pb-2.5 pt-2',
            // 밑줄은 왼쪽에서 오른쪽으로 채워진다(transform만 움직임).
            'after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:origin-left after:transition-transform after:duration-[var(--duration-slow)]',
            state === 'error' ? 'after:scale-x-100 after:bg-danger' : 'after:scale-x-0 after:bg-primary group-focus-within/field:after:scale-x-100',
          ].join(' ')}
        >
          <input
            id={id}
            value={value}
            maxLength={NICKNAME_MAX + 5}
            autoComplete="off"
            enterKeyHint="done"
            placeholder="뭐라고 불러 드릴까요?"
            disabled={disabled}
            aria-invalid={state === 'error' || undefined}
            aria-describedby={`${id}-message`}
            className="min-w-0 flex-1 bg-transparent p-0 text-[24px] font-semibold tracking-irum-tight text-fg-strong caret-primary outline-none placeholder:font-medium placeholder:text-fg-subtle disabled:opacity-60"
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

      <div className="relative mx-auto mt-auto w-[168px] pt-14">
        <span
          aria-hidden="true"
          className={[
            'absolute left-1/2 top-0 -translate-x-1/2 whitespace-nowrap rounded-[14px] bg-primary-soft px-3.5 py-2 text-body-sm font-semibold text-fg-brand transition-[opacity,translate] duration-[var(--duration-base)]',
            // 꼬리
            "after:absolute after:left-1/2 after:top-full after:-ml-1.5 after:border-[6px] after:border-b-0 after:border-transparent after:border-t-primary-soft after:content-['']",
            bubble ? 'opacity-100' : 'translate-y-1.5 opacity-0',
          ].join(' ')}
        >
          {bubble}
        </span>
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
            width={168}
            height={165}
            draggable={false}
            className="block h-auto w-full select-none animate-irum-float motion-reduce:animate-none"
          />
        </div>
        <span aria-hidden="true" className="mx-auto -mt-3 block h-5 w-[86%] rounded-[50%] bg-ink-900/10 blur-[4px]" />
      </div>
    </div>
  );
}
