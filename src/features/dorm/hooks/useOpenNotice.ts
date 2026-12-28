import { externalBrowser } from '@shared/platform';

import type { DormNotice } from '../model/types';

/** 공지를 누르면 생활관 홈페이지의 원문을 연다. 안내와 실패는 화면의 토스트로 알린다. */
export function useOpenNotice(showToast: (text: string) => void) {
  return (notice: DormNotice) => {
    showToast('원문 페이지로 이동해요');
    if (notice.url) void externalBrowser.open(notice.url).catch(() => showToast('원문 주소를 열 수 없어요'));
  };
}
