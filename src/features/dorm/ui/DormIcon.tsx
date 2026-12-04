import { Icon, type IconName, type IconProps } from '@shared/ui';

export type DormIconName = 'bell' | 'building' | 'chevron-left' | 'chevron-right' | 'mail' | 'refresh';

const ICON: Record<DormIconName, IconName> = {
  bell: 'bell',
  building: 'building',
  'chevron-left': 'caret-left',
  'chevron-right': 'caret-right',
  mail: 'mail',
  refresh: 'refresh',
};

export function DormIcon({ name, ...props }: Omit<IconProps, 'name'> & { name: DormIconName }) {
  return <Icon name={ICON[name]} {...props} />;
}
