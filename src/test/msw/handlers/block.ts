import { http, type HttpHandler } from 'msw';

import { serverTimeFromNow } from '../fixtures/serverTime';
import { mswUserId } from '../fixtures/session';
import { fail, ok } from './envelope';

// block 핸들러. 서버 UserBlockService 규칙: 본인 차단 400, 중복 차단·없는 차단 해제는 성공, 목록은 최근 차단 먼저.
export interface MswBlock {
  userId: string;
  nickname: string | null;
  withdrawn: boolean;
  createdAt: string;
}

const NAMES: Record<string, string> = { 'mate-prev-1': '지아', 'mate-prev-2': '태린', 'u-minji': '민지', 'u-doyun': '도윤', 'u-author-1': '민지' };

let blocks: MswBlock[] = [];

export const getMswBlocks = (): readonly MswBlock[] => blocks;
export const isMswBlocked = (userId: string | null | undefined): boolean => blocks.some((item) => item.userId === userId);

export function resetMswBlocks(seed: MswBlock[] = []): void {
  blocks = seed;
}

export const blockHandlers: HttpHandler[] = [
  http.get('*/api/users/blocks', ({ request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get('page') ?? 0);
    const size = Number(url.searchParams.get('size') ?? 20);
    if (!(page >= 0) || !(size >= 1 && size <= 100)) return fail(400, 'INVALID_INPUT', '입력값이 유효하지 않습니다.');
    return ok({
      content: blocks.slice(page * size, (page + 1) * size),
      page,
      size,
      totalElements: blocks.length,
      totalPages: Math.ceil(blocks.length / size),
    });
  }),

  http.post('*/api/users/:userId/block', ({ params }) => {
    const userId = String(params.userId);
    if (userId === mswUserId) return fail(400, 'SELF_BLOCK_NOT_ALLOWED', '자기 자신을 차단할 수 없습니다.');
    if (!isMswBlocked(userId)) {
      blocks = [{ userId, nickname: NAMES[userId] ?? '이룸이', withdrawn: false, createdAt: serverTimeFromNow(0) }, ...blocks];
    }
    return ok(null);
  }),

  http.delete('*/api/users/:userId/block', ({ params }) => {
    blocks = blocks.filter((item) => item.userId !== String(params.userId));
    return ok(null);
  }),
];
