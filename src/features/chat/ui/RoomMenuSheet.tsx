import { BottomSheet, Button, Icon, type IconName } from '@shared/ui';

export interface RoomMenuItem {
  icon: IconName;
  label: string;
  onSelect: () => void;
}

interface RoomMenuSheetProps {
  open: boolean;
  items: readonly RoomMenuItem[];
  onClose: () => void;
}

/** 1:1 채팅방 더보기 */
export function RoomMenuSheet({ open, items, onClose }: RoomMenuSheetProps) {
  return (
    <BottomSheet open={open} title="채팅방 메뉴" hideHeader onClose={onClose}>
      <div className="divide-y divide-border-subtle">
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            className="flex h-14 w-full items-center gap-3 text-left text-body font-semibold text-danger active:opacity-60 focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
            onClick={() => {
              onClose();
              item.onSelect();
            }}
          >
            <Icon name={item.icon} className="size-6" />
            {item.label}
          </button>
        ))}
      </div>
      <Button variant="secondary" fullWidth className="mt-3.5" onClick={onClose}>닫기</Button>
    </BottomSheet>
  );
}
