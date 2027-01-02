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

// 사진 위에 겹칠 때만 쓰는 흰 테두리. 배경 없이도 표시가 묻히지 않게 한다.
const OUTLINE = '[&>svg]:overflow-visible [&>svg]:stroke-[var(--color-white)] [&>svg]:[stroke-width:36] [&>svg]:[stroke-linejoin:round] [&>svg]:[paint-order:stroke]';

interface RelationMarkProps {
  kind: 'sent' | 'received' | 'matched';
  size?: number;
  /** 사진 위에 겹쳐 놓는다. */
  outlined?: boolean;
  className?: string;
}

// 관계 표시: 하트와 화살표 방향으로 "내가 보냄"·"나에게 옴"을 나눈다(색만으로 구분하지 않음). 배경 없이 그림만 둔다.
export function RelationMark({ kind, size = 24, outlined = false, className = 'text-coral-550' }: RelationMarkProps) {
  const label = kind === 'sent' ? '내가 좋아함' : kind === 'received' ? '나를 좋아함' : '매칭됨';
  return (
    <span
      role="img"
      aria-label={label}
      style={{ width: size, height: size }}
      className={`relative flex shrink-0 items-center justify-center ${outlined ? OUTLINE : ''} ${className}`}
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
