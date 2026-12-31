import { Icon } from '@shared/ui';

export type ReportGesture = 'swipe' | 'press' | 'profile';

interface GestureArtProps {
  gesture: ReportGesture;
  size?: 'sm' | 'lg';
}

/** 신고 동작 그림(40×28, lg는 1.3배). 움직임을 줄인 설정에서는 밀린 모양·눌린 모양으로 멈춰 있다. */
export function GestureArt({ gesture, size = 'sm' }: GestureArtProps) {
  return (
    <span aria-hidden="true" className={['relative block shrink-0', size === 'lg' ? 'h-9 w-[52px]' : 'h-7 w-10'].join(' ')}>
      <span className={['absolute left-0 top-0 block h-7 w-10 origin-top-left', size === 'lg' ? 'scale-[1.3]' : ''].join(' ')}>
        {gesture === 'swipe' ? (
          <>
            <span className="absolute inset-y-[3px] left-0 right-[15px] flex items-center justify-center rounded-[7px] bg-primary text-fg-on-brand animate-irum-art-card motion-reduce:animate-none">
              <Icon name="caret-left" className="size-3.5" />
            </span>
            <span className="absolute inset-y-[3px] right-0 w-3 rounded-[5px] bg-danger animate-irum-art-action motion-reduce:animate-none" />
          </>
        ) : null}
        {gesture === 'press' ? (
          <>
            <span className="absolute bottom-[5px] left-0 right-1.5 top-[3px] rounded-[10px] rounded-tl-[3px] bg-primary/25" />
            <span className="absolute bottom-0 right-px size-[18px] rounded-pill bg-primary/25 animate-irum-art-ripple motion-reduce:animate-none" />
            <span className="absolute bottom-1 right-[5px] size-2.5 rounded-pill bg-primary animate-irum-art-finger motion-reduce:animate-none" />
          </>
        ) : null}
        {gesture === 'profile' ? (
          <span className="absolute inset-x-0 inset-y-[3px] flex items-center justify-end rounded-[7px] bg-primary/15 pr-1 text-primary">
            <Icon name="report" className="size-4" />
          </span>
        ) : null}
      </span>
    </span>
  );
}
