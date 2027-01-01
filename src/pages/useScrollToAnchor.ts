import { useEffect } from 'react';

// 본문의 책갈피(처리방침의 device-push, delete-account) 위치로 내려간다. 본문을 그린 뒤에 부르도록 본문을 그리는 화면에서 쓴다.
export function useScrollToAnchor(id: string) {
  useEffect(() => {
    if (!id) return;
    document.getElementById(id)?.scrollIntoView?.();
  }, [id]);
}

/** 주소의 #책갈피를 id로 바꾼다. */
export const anchorFromHash = (hash: string) => decodeURIComponent(hash.slice(1));
