// 이룸봇과 나눈 대화. 서버에 기록이 없어 사용자별로 이 기기(localStorage)에만 둔다.
// 질문은 자유 입력이라 개인적인 내용이 들어갈 수 있다. 로그아웃·탈퇴하면 지운다(shared/config의 clearUserInputStorage).
// 읽을 수 없는 기록은 없는 것으로 보고, 저장소를 쓸 수 없으면(사생활 보호 모드 등) 저장 없이 진행한다.
import { USER_INPUT_STORAGE_PREFIXES } from '@shared/config/deviceStorage';

import type { ChatMessageSender } from './types';

/** 기기에 남기는 대화 한 줄. 첫인사는 화면이 붙이므로 저장하지 않는다. */
export interface BotHistoryItem {
  id: string;
  sender: ChatMessageSender;
  text: string;
  /** ISO 시각. 말풍선 옆 시각과 날짜 구분에 쓴다. */
  createdAt: string;
}

// 저장 공간이 끝없이 늘지 않게 최근 것만 남긴다. 하루 한도(10번 질문)를 다 써도 25일 치다.
export const BOT_HISTORY_LIMIT = 500;

const SENDERS: readonly unknown[] = ['me', 'other', 'system'] satisfies ChatMessageSender[];

function keyOf(userId: string): string {
  return `${USER_INPUT_STORAGE_PREFIXES.botHistory}${userId}`;
}

function isItem(value: unknown): value is BotHistoryItem {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Partial<Record<keyof BotHistoryItem, unknown>>;
  return typeof item.id === 'string'
    && typeof item.text === 'string'
    && SENDERS.includes(item.sender)
    && typeof item.createdAt === 'string'
    && !Number.isNaN(Date.parse(item.createdAt));
}

export const botHistory = {
  read(userId: string | null): BotHistoryItem[] {
    if (!userId) return [];
    try {
      const value: unknown = JSON.parse(window.localStorage.getItem(keyOf(userId)) ?? '[]');
      return Array.isArray(value) ? value.filter(isItem) : [];
    } catch {
      return [];
    }
  },
  write(userId: string | null, items: BotHistoryItem[]): void {
    if (!userId) return;
    try {
      window.localStorage.setItem(keyOf(userId), JSON.stringify(items));
    } catch {
      // 저장하지 못하면 앱을 켜 둔 동안만 이어진다.
    }
  },
};
