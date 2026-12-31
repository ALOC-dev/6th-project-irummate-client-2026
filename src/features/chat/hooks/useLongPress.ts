import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';

const LONG_PRESS_MS = 450;
const MOVE_TOLERANCE_PX = 10;

/** 꾹 누르기. 손가락이 움직이면(스크롤) 취소한다. 마우스 오른쪽 버튼과 키보드 메뉴 키도 같은 동작이다. */
export function useLongPress<T extends HTMLElement>(onLongPress: (element: T) => void) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const origin = useRef({ x: 0, y: 0 });
  const cancel = useCallback(() => clearTimeout(timer.current), []);

  useEffect(() => cancel, [cancel]);

  return {
    onPointerDown(event: PointerEvent<T>) {
      if (event.button !== 0) return;
      const element = event.currentTarget;
      origin.current = { x: event.clientX, y: event.clientY };
      cancel();
      timer.current = setTimeout(() => onLongPress(element), LONG_PRESS_MS);
    },
    onPointerMove(event: PointerEvent<T>) {
      if (Math.hypot(event.clientX - origin.current.x, event.clientY - origin.current.y) > MOVE_TOLERANCE_PX) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onContextMenu(event: MouseEvent<T>) {
      event.preventDefault();
      cancel();
      onLongPress(event.currentTarget);
    },
  };
}
