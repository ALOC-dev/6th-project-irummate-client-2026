import { Icon, type IconName, type IconProps } from '@shared/ui';

const ICON = {
  heart: 'heart',
  settings: 'gear',
} satisfies Record<string, IconName>;

export type NotificationIconName = keyof typeof ICON;

export function NotificationIcon({ name, ...props }: Omit<IconProps, 'name'> & { name: NotificationIconName }) {
  return <Icon name={ICON[name]} {...props} />;
}
