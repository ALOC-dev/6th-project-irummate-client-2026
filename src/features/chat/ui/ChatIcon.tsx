import { Icon, type IconName, type IconProps } from '@shared/ui';

const ICON = {
  'arrow-left': 'caret-left',
  chat: 'chat',
  more: 'more',
  pin: 'pin',
  plus: 'plus',
  search: 'search',
  send: 'send',
} satisfies Record<string, IconName>;

export type ChatIconName = keyof typeof ICON;

export function ChatIcon({ name, ...props }: Omit<IconProps, 'name'> & { name: ChatIconName }) {
  return <Icon name={ICON[name]} {...props} />;
}
