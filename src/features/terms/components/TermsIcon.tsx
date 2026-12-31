import { Icon, type IconName, type IconProps } from '@shared/ui';

const ICON = {
  check: 'check',
  'circle-check': 'check-circle',
  'chevron-right': 'caret-right',
} satisfies Record<string, IconName>;

export type TermsIconName = keyof typeof ICON;

export function TermsIcon({ name, ...props }: Omit<IconProps, 'name'> & { name: TermsIconName }) {
  return <Icon name={ICON[name]} {...props} />;
}
