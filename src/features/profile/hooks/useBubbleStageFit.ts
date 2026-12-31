import { useLayoutEffect, useRef, useState } from 'react';

// 닉네임 화면의 말풍선 + 이루매를 남은 높이의 가운데에 둔다.
// 앱은 키보드가 열리면 화면(웹뷰) 높이가 줄고, 웹은 하단 버튼 여백이 늘어 남은 높이가 준다. 어느 쪽이든 다시 재서 맞춘다.
// 공간이 모자라면 이루매를 MIN_WIDTH까지 줄이고, 그래도 모자라면 숨긴다(너비 0). 위치·크기는 CSS transition으로 움직이도록 값(px)으로 넘긴다.
// (flex 가운데 정렬은 값이 아니라 배치 결과라 transition이 걸리지 않는다.)
const MAX_WIDTH = 128;
const MIN_WIDTH = 72;
// 이미지 비율(128×126)
const RATIO = 126 / 128;
// 말풍선과 이루매 사이 간격(mt-5) + 이루매 아래 그림자가 아래로 더 나오는 높이
const GAP = 20;
const SHADOW = 8;

export interface BubbleStageFit {
  top: number;
  characterWidth: number;
  // 처음 잰 값은 움직이지 않고 바로 놓는다. 그 뒤 바뀔 때만 transition을 켠다.
  animate: boolean;
}

export function useBubbleStageFit<Stage extends HTMLElement, Bubble extends HTMLElement>() {
  const stageRef = useRef<Stage>(null);
  const bubbleRef = useRef<Bubble>(null);
  const [fit, setFit] = useState<BubbleStageFit>({ top: 0, characterWidth: MAX_WIDTH, animate: false });

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const bubble = bubbleRef.current;
    if (!stage || !bubble || typeof ResizeObserver !== 'function') return;

    let frame = 0;
    const measure = () => {
      const available = stage.clientHeight;
      const bubbleHeight = bubble.offsetHeight;
      const room = (available - bubbleHeight - GAP - SHADOW) / RATIO;
      // 가장 작게 줄여도 들어가지 않으면(작은 폰 + 키보드) 이루매를 0까지 줄여 숨기고 말풍선만 남긴다.
      const characterWidth = room < MIN_WIDTH ? 0 : Math.round(Math.min(MAX_WIDTH, room));
      const content = characterWidth ? bubbleHeight + GAP + characterWidth * RATIO + SHADOW : bubbleHeight;
      const top = Math.max(0, Math.round((available - content) / 2));
      setFit((current) =>
        current.top === top && current.characterWidth === characterWidth ? current : { ...current, top, characterWidth },
      );
    };

    measure();
    frame = requestAnimationFrame(() => setFit((current) => (current.animate ? current : { ...current, animate: true })));
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(bubble);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return { stageRef, bubbleRef, fit };
}
