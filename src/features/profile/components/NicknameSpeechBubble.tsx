import { TextField } from '@shared/ui';

import { NICKNAME_MAX } from '../model/nicknameSchema';

export interface NicknameSpeechBubbleProps {
  value: string;
  onChange(value: string): void;
  // 입력칸 아래 안내(길이·중복 등)
  errorMessage?: string | undefined;
  disabled?: boolean;
}

const CHARACTER_SRC = '/brand/avatars/origin.webp';

// 닉네임 입력: 화면 가운데 아래의 캐릭터가 말풍선으로 묻고, 말풍선 안에서 닉네임을 입력한다.
// 캐릭터는 꾸밈 그림이라 스크린리더가 건너뛰고, 질문은 화면 제목이 전한다.
export function NicknameSpeechBubble({ value, onChange, errorMessage, disabled = false }: NicknameSpeechBubbleProps) {
  return (
    // 남는 높이를 채우고 아래로 붙여 캐릭터가 화면 가운데 아래(다음 버튼 위)에 오게 한다.
    // 20rem은 위쪽 진행 막대·제목·설명과 아래 버튼이 차지하는 높이다. 화면이 낮거나 키보드가 열리면 내용 높이만큼만 쓴다.
    <div className="flex min-h-[calc(100dvh-20rem)] flex-col items-center justify-end">
      <div className="relative w-full rounded-[28px] bg-surface-card px-5 pb-5 pt-4 shadow-glass ring-1 ring-inset ring-glass-edge">
        <p aria-hidden="true" className="m-0 mb-3 text-body font-semibold text-fg-strong">
          뭐라고 불러 드릴까요?
        </p>
        <TextField
          label="닉네임"
          labelHidden
          value={value}
          maxLength={NICKNAME_MAX + 5}
          autoComplete="off"
          enterKeyHint="done"
          placeholder="닉네임 입력"
          disabled={disabled}
          errorMessage={errorMessage}
          helperText={errorMessage ? undefined : `${value.trim().length}/${NICKNAME_MAX}`}
          onChange={(event) => onChange(event.target.value)}
        />
        {/* 말풍선 꼬리: 아래 캐릭터를 가리킨다. */}
        <span
          aria-hidden="true"
          className="absolute -bottom-2.5 left-1/2 size-5 -translate-x-1/2 rotate-45 rounded-[4px] bg-surface-card shadow-[4px_4px_8px_-4px_var(--color-ink-300)]"
        />
      </div>
      <img src={CHARACTER_SRC} alt="" width={180} height={177} className="mt-6 block h-auto w-[180px] select-none" draggable={false} />
    </div>
  );
}
