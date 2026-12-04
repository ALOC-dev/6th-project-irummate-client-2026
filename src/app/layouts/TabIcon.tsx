import { Icon, type IconName } from '@shared/ui';

import { paths, type TabRoot } from '../router/paths';

const ICON: Record<TabRoot, IconName> = {
  [paths.home]: 'home',
  [paths.match]: 'users',
  [paths.mate]: 'hand-heart',
  [paths.my]: 'user',
};

export function TabIcon({ tab }: { tab: TabRoot }) {
  return <Icon name={ICON[tab]} className="size-6" />;
}
