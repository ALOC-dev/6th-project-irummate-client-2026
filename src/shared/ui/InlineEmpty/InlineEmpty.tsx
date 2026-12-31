import type { ReactNode } from 'react';

import { Icon, type IconName } from '../Icon/Icon';

export interface InlineEmptyProps {
  icon: IconName;
  title: string;
  /** 제목 아래 강조 한 줄(예: 다음 일정) */
  detail?: ReactNode;
  tone?: 'empty' | 'error';
  className?: string;
}

/** 카드 안의 작은 빈 상태. 배경 없이 채운 아이콘과 글자만 한 줄로 놓는다. */
export function InlineEmpty({ icon, title, detail, tone = 'empty', className }: InlineEmptyProps) {
  return (
    <div className={['flex items-center gap-2.5', className].filter(Boolean).join(' ')}>
      <Icon name={icon} className={['size-7 shrink-0', tone === 'error' ? 'text-danger' : 'text-primary'].join(' ')} />
      <div className="min-w-0 flex-1 text-left">
        <p className="m-0 text-body-sm font-semibold text-fg-body">{title}</p>
        {detail ? <p className="m-0 mt-0.5 text-caption font-semibold text-fg-brand">{detail}</p> : null}
      </div>
    </div>
  );
}
