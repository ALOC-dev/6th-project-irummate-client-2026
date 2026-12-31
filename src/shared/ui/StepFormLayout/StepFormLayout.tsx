import { useEffect, useState, type FormEvent, type ReactNode } from 'react';

import { keyboard, type KeyboardState } from '@shared/platform';

import { Icon } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';

export interface StepFormLayoutProps {
  /** 비우면 단계 표시를 그리지 않는다(예: 설문 수정). */
  step?: { current: number; total: number };
  /** 제목이 없으면 이 글이 화면 제목(h1)이 되고 두 배 크기로 그린다. */
  eyebrow?: string;
  /** 비우면 머리말(eyebrow)이 제목 자리를 맡는다. */
  title?: ReactNode;
  description?: ReactNode;
  /** 켜면 설명 앞에 정보(i) 아이콘을 붙인다(가입 입력 화면의 안내 문구). */
  descriptionInfo?: boolean;
  onBack?: () => void;
  backLabel?: string;
  /** 헤더 오른쪽(예: 건너뛰기). */
  headerAction?: ReactNode;
  /** 하단 고정 영역. 보통 Button 하나. 키보드가 열리면 키보드 바로 위에 붙는다. */
  footer: ReactNode;
  /** 넘기면 본문과 하단을 form으로 감싼다. 하단 버튼을 type="submit"으로 두면 키보드의 완료 키로도 제출된다. */
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  /**
   * 켜면 본문(children)이 제목 아래 남은 높이를 정확히 채운다. 키보드가 열려 화면이 줄면 본문도 같이 준다.
   * 본문 안에서 남은 높이에 맞춰 배치할 때 쓴다(예: 닉네임 화면의 가운데 정렬). 넘치는 내용은 본문이 직접 맞춘다.
   */
  fillBody?: boolean;
  children: ReactNode;
}

const CLOSED: KeyboardState = { open: false, height: 0 };

/** 단계형 입력 화면 틀: 상단(뒤로·진행 막대·단계), 제목, 스크롤되는 본문, 하단 고정 버튼. */
export function StepFormLayout({
  step,
  eyebrow,
  title,
  description,
  descriptionInfo = false,
  onBack,
  backLabel = '뒤로',
  headerAction,
  footer,
  onSubmit,
  fillBody = false,
  children,
}: StepFormLayoutProps) {
  const [kb, setKb] = useState<KeyboardState>(CLOSED);

  useEffect(() => keyboard.onChange(setKb), []);

  const hasHeader = Boolean(onBack || step || headerAction);

  const body = (
    <>
      <div
        className={[
          'min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 pt-2 [scrollbar-width:none] [mask-image:linear-gradient(to_bottom,transparent,black_12px,black_calc(100%-24px),transparent)]',
          fillBody ? 'flex flex-col' : '',
        ].join(' ')}
      >
        <div className="mb-7 pt-2">
          {title ? (
            <>
              {eyebrow ? (
                <p className="text-[13px] font-medium tracking-irum-normal text-fg-brand">{eyebrow}</p>
              ) : null}
              <h1 className={[
                'text-title-1 leading-8 font-semibold tracking-irum-tight break-keep text-balance text-fg-strong',
                eyebrow ? 'mt-1.5' : '',
              ].join(' ')}>{title}</h1>
            </>
          ) : eyebrow ? (
            // 제목이 없으면 머리말이 화면 제목(h1)을 맡고 두 배 크기로 그린다(가입 입력 화면).
            <h1 className="text-[26px] font-semibold tracking-irum-normal text-fg-brand">{eyebrow}</h1>
          ) : null}
          {description ? (
            descriptionInfo ? (
              // 아이콘을 첫 줄 높이(22px)의 가운데에 맞추고, 여러 줄이면 글이 아이콘 오른쪽에서 정렬되게 한다.
              <p className="mt-2 flex gap-1.5 text-body-sm leading-5.5 break-keep text-fg-muted">
                <Icon name="info" className="mt-0.75 size-4 shrink-0 text-fg-subtle" />
                <span>{description}</span>
              </p>
            ) : (
              <p className="mt-2 text-body-sm leading-5.5 break-keep text-fg-muted">{description}</p>
            )
          ) : null}
        </div>
        <div className={['flex flex-col gap-6', fillBody ? 'min-h-0 flex-1' : ''].join(' ')}>{children}</div>
      </div>
      <div
        className="shrink-0 px-5 pt-2"
        style={{ paddingBottom: kb.open ? `calc(12px + ${kb.height}px)` : 'calc(16px + var(--safe-area-bottom))' }}
      >
        {footer}
      </div>
    </>
  );

  return (
    <div className="mx-auto flex h-dvh w-full max-w-[480px] flex-col pt-[var(--safe-area-top)]">
      {hasHeader ? (
        <header className="flex h-[var(--topbar-height)] shrink-0 items-center gap-3 px-4">
          {onBack ? (
            <IconButton label={backLabel} variant="glass" size="sm" onClick={onBack}>
              <Icon name="caret-left" className="size-5.5 text-fg-strong" />
            </IconButton>
          ) : null}
          <div className="flex flex-1 items-center gap-3">
            {step ? (
              <>
                <div
                  role="progressbar"
                  aria-label="진행 단계"
                  aria-valuemin={0}
                  aria-valuemax={step.total}
                  aria-valuenow={step.current}
                  aria-valuetext={`${step.total}단계 중 ${step.current}단계`}
                  className="flex flex-1 gap-1.5"
                >
                  {Array.from({ length: step.total }, (_, i) => (
                    <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-pill bg-glass-soft ring-1 ring-inset ring-border-subtle">
                      <span
                        className={[
                          'block h-full rounded-pill bg-linear-to-r from-(--color-blue-400) to-primary',
                          'origin-left transition-[scale] duration-[var(--duration-spring)] ease-irum-glide',
                          i < step.current ? 'scale-x-100' : 'scale-x-0',
                        ].join(' ')}
                      />
                    </span>
                  ))}
                </div>
                <span aria-hidden="true" className="text-caption font-medium tabular-nums text-fg-subtle">
                  <span className="text-fg-brand">{step.current}</span> / {step.total}
                </span>
              </>
            ) : null}
          </div>
          {headerAction}
        </header>
      ) : null}
      {onSubmit ? (
        <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">{body}</form>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">{body}</div>
      )}
    </div>
  );
}
