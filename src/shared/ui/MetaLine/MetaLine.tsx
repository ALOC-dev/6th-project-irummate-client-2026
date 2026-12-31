import type { ReactNode } from 'react';

export type MetaLineAccent = 'brand' | 'strong' | 'none';

export interface MetaLineProps {
  /** 나란히 둘 정보 조각. 비어 있는 조각은 뺀다. */
  items: ReactNode[];
  /** 첫 조각의 색. 나머지 조각은 감싸는 글자색을 따른다. */
  accent?: MetaLineAccent;
  /** accent 대신 강조 조각에 직접 줄 색 클래스(예: 분류 색). */
  accentClassName?: string;
  /** 첫 조각 대신 마지막 조각을 강조한다(예: 학과 26학번). 조각이 하나면 강조하지 않는다. */
  accentLast?: boolean;
  className?: string;
}

const ACCENT: Record<MetaLineAccent, string> = {
  brand: 'font-semibold text-fg-brand',
  strong: 'font-semibold text-fg-strong',
  none: '',
};

const SEPARATOR = /\s+[·•]\s+/;

/** 서버·데이터 문자열의 ' · ' 구분을 조각으로 나눈다. */
export function splitMeta(text: string): string[] {
  return text.split(SEPARATOR).filter(Boolean);
}

/**
 * 여러 정보를 가운뎃점(·) 없이 한 줄에 놓는다. 구분은 점 대신 색과 간격으로 한다:
 * 강조 조각(기본은 첫 조각)은 강조색, 나머지는 감싸는 글자색.
 */
export function MetaLine({ items, accent = 'brand', accentClassName, accentLast = false, className }: MetaLineProps) {
  const parts = items.filter((item) => item !== null && item !== undefined && item !== false && item !== '');
  const accentAt = accentLast ? (parts.length > 1 ? parts.length - 1 : -1) : 0;
  return (
    <span className={['inline-flex flex-wrap items-baseline gap-x-1.5', className].filter(Boolean).join(' ')}>
      {parts.map((part, index) => (
        <span key={index} className={index === accentAt ? accentClassName ?? ACCENT[accent] : undefined}>{part}</span>
      ))}
    </span>
  );
}
