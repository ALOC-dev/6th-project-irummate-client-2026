import type { SVGProps } from 'react';

import { ICON_PATHS, type IconName } from './iconPaths';

export type { IconName };

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'children' | 'fill' | 'stroke' | 'viewBox'> {
  name: IconName;
}

/** 앱의 모든 아이콘. 속을 채운 모양 한 벌이고, 색은 글자색(currentColor)을 따른다. */
export function Icon({ name, ...props }: IconProps) {
  return (
    <svg aria-hidden="true" focusable="false" {...props} viewBox="0 0 256 256" fill="currentColor">
      {ICON_PATHS[name].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
