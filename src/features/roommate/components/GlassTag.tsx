import type { ReactNode } from 'react';

import { attachLiquidGlass } from '@shared/lib';
import { Icon, type IconName } from '@shared/ui';

import type { CardTag, CardTagKind } from '../model/cardTags';

const TAG_ICON: Record<CardTagKind, IconName> = {
  NON_SMOKING: 'cigarette-slash',
  SMOKING: 'cigarette',
  BEDTIME: 'moon',
  SNORING: 'ear',
  SLEEP_TALKING: 'chat-teardrop-dots',
  ORGANIZING_STYLE: 'broom',
  SHOWER_FREQUENCY: 'shower',
  EATING_IN_ROOM: 'fork-knife',
  TEMPERATURE_PREFERENCE: 'thermometer',
  SPEAKER_STYLE: 'speaker-high',
  CALL_IN_ROOM: 'phone',
};

const refract = (element: HTMLElement | null) => (element ? attachLiquidGlass(element, { radius: 14, bezel: 10, blur: 1 }) : undefined);

// 거의 투명한 유리 태그. 아이콘과 글자를 나란히 둔다.
export function GlassTag({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span ref={refract} className="inline-flex h-7 items-center gap-1 rounded-pill pl-2 pr-2.5 text-caption font-semibold whitespace-nowrap text-fg-strong glass-tag">
      {icon}
      {children}
    </span>
  );
}

export function TraitTag({ tag }: { tag: CardTag }) {
  return <GlassTag icon={<Icon name={TAG_ICON[tag.kind]} className="size-3.5 shrink-0 text-fg-body" />}>{tag.label}</GlassTag>;
}
