import { useEffect } from 'react';

// 본문의 책갈피(처리방침의 device-push, delete-account) 위치로 내려간다. 본문을 그린 뒤에 부르도록 본문을 그리는 화면에서 쓴다.
export function useScrollToAnchor(id: string) {
  useEffect(() => {
    if (!id) return;
    document.getElementById(id)?.scrollIntoView?.();
  }, [id]);
}

/** 주소의 #책갈피를 id로 바꾼다. 책갈피는 영문뿐이라 디코딩하지 않는다(깨진 주소면 예외가 나 화면이 뜨지 않는다). */
export const anchorFromHash = (hash: string) => hash.slice(1);
