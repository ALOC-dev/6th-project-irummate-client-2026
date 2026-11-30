import type { SVGProps } from 'react';

// 약관 화면에서만 쓰는 아이콘(v1.6 icon-check·icon-circle·icon-circle-check·icon-chevron-right). 색은 글자색(currentColor)을 따른다.
const PATHS = {
  check: ['M20 6 9 17l-5-5'],
  circle: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'],
  'circle-check': ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'm9 12 2 2 4-4'],
  'chevron-right': ['m9 18 6-6-6-6'],
} as const;

export type TermsIconName = keyof typeof PATHS;

export function TermsIcon({ name, ...props }: { name: TermsIconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
