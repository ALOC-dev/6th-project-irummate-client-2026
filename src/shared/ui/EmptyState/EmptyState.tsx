import type { ReactNode } from 'react';

import { Icon, type IconName } from '../Icon/Icon';

export type EmptyStateTone = 'empty' | 'error';
/** 움직이는 그림. chat: 말풍선이 열리며 입력 중 점, sleep: 잠든 종과 Zzz, search: 빈 목록 위를 훑는 돋보기 */
export type EmptyStateArt = 'chat' | 'sleep' | 'search';

export interface EmptyStateProps {
  /** 움직이는 그림 또는 아이콘. error인데 비우면 느낌표만 크게 보인다. */
  art?: EmptyStateArt | IconName;
  tone?: EmptyStateTone;
  title: string;
  description?: string;
  action?: ReactNode;
}

const ARTS: ReadonlySet<string> = new Set<EmptyStateArt>(['chat', 'sleep', 'search']);

function isArt(value: EmptyStateArt | IconName): value is EmptyStateArt {
  return ARTS.has(value);
}

function Shadow() {
  return <span className="absolute bottom-0 left-1/2 h-2 w-14 -translate-x-1/2 rounded-pill bg-ink-900/8 blur-[3px]" />;
}

function ChatArt() {
  // 점은 SVG 안이 아니라 HTML로 둔다: SVG 자식의 transform 애니메이션은 합성되지 않아 매 프레임 다시 그린다.
  return (
    <>
      <span className="absolute top-2 left-1/2 size-[76px] -translate-x-1/2 origin-bottom-left animate-irum-bubble-open text-primary motion-reduce:animate-none">
        <Icon name="chat" className="size-full" />
        <span className="absolute inset-0 flex items-center justify-center gap-[7px]">
          {[0, 1, 2].map((index) => (
            <span
              key={index}
              className="size-[8px] rounded-pill bg-fg-on-brand animate-irum-typing motion-reduce:animate-none"
              style={{ animationDelay: `${760 + index * 160}ms` }}
            />
          ))}
        </span>
      </span>
      <Shadow />
    </>
  );
}

function SleepArt() {
  return (
    <>
      <span className="absolute top-3 left-1/2 -ml-9 origin-top animate-irum-sway text-primary motion-reduce:animate-none">
        <Icon name="bell" className="size-[68px]" />
      </span>
      {[
        { size: 'text-[17px]', pos: 'top-6 right-5', delay: '0s' },
        { size: 'text-[22px]', pos: 'top-0 right-0', delay: '0.9s' },
        { size: 'text-[28px]', pos: '-top-6 -right-4', delay: '1.8s' },
      ].map((z) => (
        <span
          key={z.delay}
          className={`absolute ${z.pos} ${z.size} animate-irum-zzz font-extrabold leading-none text-primary opacity-0 motion-reduce:animate-none motion-reduce:opacity-60`}
          style={{ animationDelay: z.delay }}
        >
          z
        </span>
      ))}
      <Shadow />
    </>
  );
}

function SearchArt() {
  return (
    <>
      <span className="absolute inset-x-4 top-[34px] flex flex-col gap-2.5">
        <span className="h-2.5 w-full rounded-pill bg-ink-100" />
        <span className="h-2.5 w-3/4 rounded-pill bg-ink-100" />
        <span className="h-2.5 w-1/2 rounded-pill bg-ink-100" />
      </span>
      <span className="absolute top-3 left-1/2 -ml-7 animate-irum-search text-primary motion-reduce:animate-none">
        <Icon name="search" className="size-14" />
      </span>
    </>
  );
}

function IconArt({ icon, tone }: { icon: IconName; tone: EmptyStateTone }) {
  return (
    <>
      <span className="absolute top-2 left-1/2 -ml-[34px] animate-irum-float text-primary motion-reduce:animate-none">
        <Icon name={icon} className="size-[68px]" />
        {tone === 'error' ? (
          <span className="absolute -top-1 -right-2 flex size-7 animate-irum-pop items-center justify-center rounded-pill bg-danger text-fg-on-brand ring-3 ring-fg-on-brand [animation-delay:200ms] motion-reduce:animate-none">
            <Icon name="exclamation" className="size-4" />
          </span>
        ) : null}
      </span>
      <Shadow />
    </>
  );
}

function AlertArt() {
  return (
    <>
      <span className="absolute top-2 left-1/2 -ml-9 flex size-[72px] animate-irum-shake items-center justify-center rounded-pill bg-danger text-fg-on-brand shadow-sm motion-reduce:animate-none">
        <Icon name="exclamation" className="size-10" />
      </span>
      <Shadow />
    </>
  );
}

function Art({ art, tone }: { art: EmptyStateArt | IconName | undefined; tone: EmptyStateTone }) {
  if (!art) return tone === 'error' ? <AlertArt /> : <IconArt icon="tray" tone={tone} />;
  if (!isArt(art)) return <IconArt icon={art} tone={tone} />;
  if (art === 'chat') return tone === 'error' ? <IconArt icon="chat" tone={tone} /> : <ChatArt />;
  return art === 'sleep' ? <SleepArt /> : <SearchArt />;
}

/** 비어 있거나 불러오지 못한 화면. 배경 없는 채운 아이콘 그림, 제목, 설명, 행동 버튼 순서다. */
export function EmptyState({ art, tone = 'empty', title, description, action }: EmptyStateProps) {
  return (
    <div className="flex min-h-56 flex-col items-center justify-center px-6 py-10 text-center">
      <div aria-hidden="true" className="relative mb-5 h-[100px] w-[120px]">
        <Art art={art} tone={tone} />
      </div>
      <h3 className="m-0 max-w-72 text-title-3 font-bold tracking-irum-tight text-fg-strong">{title}</h3>
      {description ? <p className="m-0 mt-1.5 max-w-64 text-body-sm leading-[22px] text-fg-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
