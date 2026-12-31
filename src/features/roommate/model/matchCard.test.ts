import { describe, expect, it } from 'vitest';

import { MATE_NAME_PLACEHOLDER } from '../config/matching';
import { toMatchCard, toMatchCards } from './matchCard';

const raw = {
  userId: 'abc',
  name: '서버닉네임',
  gender: 'FEMALE',
  age: 21,
  introduce: '안녕',
  imageUrl: null,
  department: '컴퓨터과학부 · 26학번',
  matchPercentage: 91.5,
  matchStatus: 'RECOMMENDED',
  matchDate: '2026-12-02T09:00:00',
  smokingStatus: 0,
  preferredAnswers: [
    { field: 'BEDTIME', value: 3 },
    { field: 'UNKNOWN_FIELD', value: 1 },
    { field: 'SNORING', value: 'x' },
  ],
};

describe('toMatchCard', () => {
  it('서버 카드를 읽고, 이름은 대체 문구로, 모르는 중요 항목은 버린다', () => {
    expect(toMatchCard(raw)).toEqual({
      userId: 'abc',
      displayName: MATE_NAME_PLACEHOLDER,
      gender: 'FEMALE',
      age: 21,
      introduce: '안녕',
      imageUrl: null,
      department: '컴퓨터과학부 · 26학번',
      matchPercentage: 91.5,
      matchStatus: 'RECOMMENDED',
      matchDate: '2026-12-02T09:00:00',
      smokingStatus: 0,
      preferredAnswers: [{ field: 'BEDTIME', value: 3 }],
    });
  });

  it.each([
    ['상대 ID 없음', { ...raw, userId: undefined }],
    ['상대 ID 빈 글자', { ...raw, userId: '' }],
    ['객체가 아님', 'abc'],
    ['null', null],
  ])('%s → null', (_, input) => {
    expect(toMatchCard(input)).toBeNull();
  });

  it('빠진 값은 null·빈 값으로 둔다', () => {
    expect(toMatchCard({ userId: 'x' })).toMatchObject({
      age: null,
      introduce: '',
      department: null,
      matchPercentage: null,
      matchStatus: '',
      matchDate: null,
      preferredAnswers: [],
    });
  });

  it('목록에서 읽을 수 없는 카드만 뺀다', () => {
    expect(toMatchCards([raw, null, { userId: 'y' }]).map((card) => card.userId)).toEqual(['abc', 'y']);
  });
});
