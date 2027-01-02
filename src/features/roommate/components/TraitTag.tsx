import type { ReactNode } from 'react';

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

// 흰 카드와 같은 흰 바탕과 그림자에 아이콘과 글자를 나란히 둔 태그.
export function CardTagPill({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex h-7 items-center gap-1 rounded-pill pl-2 pr-2.5 text-caption font-semibold whitespace-nowrap text-fg-strong bg-surface-card shadow-sm">
      {icon}
      {children}
    </span>
  );
}

export function TraitTag({ tag }: { tag: CardTag }) {
  return <CardTagPill icon={<Icon name={TAG_ICON[tag.kind]} className="size-3.5 shrink-0 text-fg-body" />}>{tag.label}</CardTagPill>;
}
