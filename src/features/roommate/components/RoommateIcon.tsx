import { Icon, type IconName } from '@shared/ui';

export type RoommateIconName = 'chevron-left' | 'chevron-right' | 'check' | 'mail' | 'bell' | 'heart' | 'sparkles';

const ICON: Record<RoommateIconName, IconName> = {
  'chevron-left': 'caret-left',
  'chevron-right': 'caret-right',
  check: 'check',
  mail: 'mail',
  bell: 'bell',
  heart: 'heart',
  sparkles: 'sparkle',
};

export function RoommateIcon({ name, className }: { name: RoommateIconName; className?: string }) {
  return <Icon name={ICON[name]} className={className} />;
}

interface RelationMarkProps {
  kind: 'sent' | 'received' | 'matched';
  size?: number;
}

// 관계 표시: 하트와 화살표 방향으로 "내가 보냄"·"나에게 옴"을 나눈다(색만으로 구분하지 않음). 배경과 윤곽선 없이 그림만 둔다.
export function RelationMark({ kind, size = 24 }: RelationMarkProps) {
  const label = kind === 'sent' ? '내가 좋아함' : kind === 'received' ? '나를 좋아함' : '매칭됨';
  return (
    <span
      role="img"
      aria-label={label}
      style={{ width: size, height: size }}
      className="relative flex shrink-0 items-center justify-center text-coral-550"
    >
      {kind === 'matched' ? (
        <Icon name="check" className="size-full" />
      ) : (
        <>
          <Icon name="heart" className={['absolute size-[68%]', kind === 'sent' ? 'bottom-0 left-0' : 'right-0 top-0'].join(' ')} />
          <Icon
            name={kind === 'sent' ? 'arrow-up-right' : 'arrow-down-left'}
            className={['absolute size-[54%]', kind === 'sent' ? 'right-0 top-0' : 'bottom-0 left-0'].join(' ')}
          />
        </>
      )}
    </span>
  );
}
