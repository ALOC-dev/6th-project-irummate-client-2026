import { useRef } from 'react';

import { openMail } from '@shared/lib';

import { Icon } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';

export interface MailButtonProps {
  label: string;
  /** 봉투에서 퍼진 배경이 화면을 덮었을 때 부른다. 여기서 화면을 옮긴다. */
  onOpen: () => void;
}

/** 머리글의 채팅 버튼. 누르면 봉투가 열리고, 배경색으로 물들며 퍼져 다음 화면이 된다. */
export function MailButton({ label, onOpen }: MailButtonProps) {
  const ref = useRef<HTMLSpanElement>(null);
  return (
    <IconButton label={label} variant="ghost" size="sm" onClick={() => openMail(ref.current, onOpen)}>
      <span ref={ref} className="inline-flex"><Icon name="mail" className="size-[22px] text-fg-brand" /></span>
    </IconButton>
  );
}
