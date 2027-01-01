import { afterEach, describe, expect, it, vi } from 'vitest';

import { botHistory, type BotHistoryItem } from './botHistory';

const item: BotHistoryItem = { id: 'me-1', sender: 'me', text: '통금이 언제야?', createdAt: '2027-01-01T08:00:00.000Z' };

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('botHistory', () => {
  it('사용자별로 저장하고 읽는다', () => {
    botHistory.write('user-a', [item]);
    expect(botHistory.read('user-a')).toEqual([item]);
    expect(botHistory.read('user-b')).toEqual([]);
  });

  it('사용자를 모르면 저장하지 않는다', () => {
    botHistory.write(null, [item]);
    expect(window.localStorage).toHaveLength(0);
    expect(botHistory.read(null)).toEqual([]);
  });

  it('읽을 수 없는 기록은 버린다', () => {
    window.localStorage.setItem('irummate.botHistory.user-a', JSON.stringify([item, { id: 1 }, null, { ...item, createdAt: '어제' }]));
    expect(botHistory.read('user-a')).toEqual([item]);
    window.localStorage.setItem('irummate.botHistory.user-a', '{깨짐');
    expect(botHistory.read('user-a')).toEqual([]);
  });
});
