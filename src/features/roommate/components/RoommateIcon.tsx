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

// 관계 표시: 하트와 화살표 방향으로 "내가 보냄"·"나에게 옴"을 나눈다(색만으로 구분하지 않음).
export function RelationMark({ kind, size = 24 }: { kind: 'sent' | 'received' | 'matched'; size?: number }) {
  const label = kind === 'sent' ? '내가 좋아함' : kind === 'received' ? '나를 좋아함' : '매칭됨';
  const tone = kind === 'matched' ? 'bg-coral-550 text-fg-on-brand' : 'bg-[var(--color-white)] text-coral-550';
  return (
    <span
      role="img"
      aria-label={label}
      style={{ width: size, height: size }}
      className={`relative flex items-center justify-center rounded-pill shadow-[0_0_0_2px_var(--color-white),var(--shadow-xs)] ${tone}`}
    >
      {kind === 'matched' ? (
        <Icon name="check" className="size-[62%]" />
      ) : (
        <>
          <Icon name="heart" className={['absolute size-[52%]', kind === 'sent' ? 'left-[12%] top-[34%]' : 'right-[12%] top-[14%]'].join(' ')} />
          <Icon
            name={kind === 'sent' ? 'arrow-up-right' : 'arrow-down-left'}
            className={['absolute size-[44%]', kind === 'sent' ? 'right-[10%] top-[10%]' : 'bottom-[10%] left-[10%]'].join(' ')}
          />
        </>
      )}
    </span>
  );
}
