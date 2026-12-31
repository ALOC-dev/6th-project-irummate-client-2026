import { isAppError } from '@shared/api';
import { seedOf } from '@shared/lib';
import { Avatar, BottomSheet, Button } from '@shared/ui';

import { useBlockUser } from '../hooks/useBlocks';
import type { BlockTarget } from '../model/block';

interface BlockSheetProps {
  open: boolean;
  target: BlockTarget | null;
  onClose: () => void;
  onBlocked: (target: BlockTarget) => void;
  /** 차단한 뒤 운영팀에 알릴 신고. 결과를 기다리지 않고, 실패해도 차단은 그대로다. */
  onReport?: ((target: BlockTarget) => Promise<unknown>) | undefined;
}

/** 차단 확인 시트. 채팅방 더보기·메시지 메뉴·매칭 프로필이 함께 쓴다. */
export function BlockSheet({ open, target, onClose, onBlocked, onReport }: BlockSheetProps) {
  const block = useBlockUser();
  const title = target?.name ? `${target.name} 님을 차단할까요?` : '이 사용자를 차단할까요?';
  const close = () => {
    block.reset();
    onClose();
  };
  const submit = () => {
    if (!target || block.isPending) return;
    block.mutate(target.userId, {
      onSuccess: () => {
        void onReport?.(target).catch(() => undefined);
        onBlocked(target);
      },
    });
  };
  const error = block.isError
    ? isAppError(block.error) ? block.error.message : '차단하지 못했어요. 잠시 후 다시 시도해 주세요.'
    : null;

  return (
    <BottomSheet open={open && target !== null} title={title} hideHeader tone="confirm" onClose={close}>
      <div className="ml-2">
        <div className="flex items-center gap-3.5">
          <Avatar name={target?.name ?? ''} seed={seedOf(target?.userId)} size={52} decorative />
          <h2 className="m-0 min-w-0 flex-1 text-title-2 font-bold tracking-irum-tight text-fg-strong">{title}</h2>
        </div>
        <p className="m-0 mt-4 text-body-sm leading-[22px] text-fg-body">
          매칭과 1:1 채팅이 끝나고
          <br />
          모집 글도 보이지 않아요
        </p>
        <p className="m-0 mt-1.5 text-body-sm leading-[22px] font-semibold text-fg-strong">MY에서 언제든 풀 수 있어요</p>
        {error ? <p role="alert" className="m-0 mt-2 text-caption font-medium text-danger">{error}</p> : null}
      </div>
      <div className="mt-5 flex gap-2">
        <Button variant="secondary" className="flex-1" disabled={block.isPending} onClick={close}>취소</Button>
        <Button variant="danger" className="flex-1" loading={block.isPending} onClick={submit}>차단하기</Button>
      </div>
    </BottomSheet>
  );
}
