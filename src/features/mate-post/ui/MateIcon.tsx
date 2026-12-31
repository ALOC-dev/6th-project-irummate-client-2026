import { Icon, type IconName, type IconProps } from '@shared/ui';

const ICON = {
  bookmark: 'bookmark',
  calendar: 'calendar',
  'chevron-down': 'caret-down',
  'chevron-left': 'caret-left',
  'chevron-right': 'caret-right',
  chat: 'chat',
  check: 'check',
  clock: 'clock',
  dollar: 'coins',
  ellipsis: 'more',
  'hand-heart': 'hand-heart',
  mail: 'mail',
  map: 'map-pin',
  palette: 'palette',
  pencil: 'pencil',
  plus: 'plus',
  search: 'search',
  utensils: 'fork-knife',
  wallet: 'wallet',
  x: 'x',
} satisfies Record<string, IconName>;

export type MateIconName = keyof typeof ICON;

export function MateIcon({ name, ...props }: Omit<IconProps, 'name'> & { name: MateIconName }) {
  return <Icon name={ICON[name]} {...props} />;
}
