import { Icon, type IconName } from '@shared/ui';

export type MyMenuIconName = 'survey' | 'inquiry' | 'notification';

const ICON: Record<MyMenuIconName, IconName> = {
  survey: 'clipboard',
  inquiry: 'inquiry',
  notification: 'bell',
};

export function MyMenuIcon({ name }: { name: MyMenuIconName }) {
  return <Icon name={ICON[name]} />;
}
