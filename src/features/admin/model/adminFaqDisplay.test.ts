import { describe, expect, it } from 'vitest';

import { AppError } from '@shared/api';

import type { AdminFaq, AdminFaqInput } from '../api/adminFaqApi';
import {
  activeFailureMessage,
  addFailureMessage,
  addResultMessage,
  faqInputErrors,
  groupFaqsByCategory,
  newFaqSourceKey,
  seedResultMessage,
  trimFaqInput,
} from './adminFaqDisplay';

const faq = (id: number, category: AdminFaq['category']): AdminFaq => ({
  id,
  sourceKey: `k${id}`,
  category,
  question: `질문 ${id}`,
  answer: '답변',
  active: true,
});

const input: AdminFaqInput = { sourceKey: 'rule.quiet-hours', category: 'RULE', question: '소등 시간은?', answer: '자정이에요.' };

describe('groupFaqsByCategory', () => {
  it('분류 순서대로 묶고, 빈 분류는 빼며, 묶음 안은 받은 순서 그대로다', () => {
    const groups = groupFaqsByCategory([faq(1, 'RULE'), faq(2, 'PAYMENT'), faq(3, 'RULE')]);
    expect(groups.map((group) => [group.category, group.faqs.map((item) => item.id)])).toEqual([
      ['PAYMENT', [2]],
      ['RULE', [1, 3]],
    ]);
  });

  it('FAQ가 없으면 빈 목록', () => {
    expect(groupFaqsByCategory([])).toEqual([]);
  });
});

describe('faqInputErrors', () => {
  it('올바른 입력은 오류가 없다. 키 앞뒤 공백은 지우고 검사한다', () => {
    expect(faqInputErrors(input)).toEqual({});
    expect(faqInputErrors({ ...input, sourceKey: ' rule.quiet-hours ' })).toEqual({});
  });

  it.each([
    ['', '키는'],
    ['Upper.case', '키는'],
    ['.starts-with-dot', '키는'],
    ['한글키', '키는'],
    ['a'.repeat(101), '키는'],
  ])('키 %s → 오류', (sourceKey, expected) => {
    expect(faqInputErrors({ ...input, sourceKey }).sourceKey).toContain(expected);
  });

  it.each([
    ['a'.repeat(100), undefined],
    ['0_a-b.c', undefined],
  ])('키 %s → 통과', (sourceKey, expected) => {
    expect(faqInputErrors({ ...input, sourceKey }).sourceKey).toBe(expected);
  });

  it.each([
    ['question', '   ', '질문을 적어 주세요'],
    ['question', 'a'.repeat(501), '질문은 500자까지 적을 수 있어요'],
    ['answer', '', '답변을 적어 주세요'],
    ['answer', 'a'.repeat(8001), '답변은 8,000자까지 적을 수 있어요'],
  ] as const)('%s "%s…" → %s', (field, value, expected) => {
    expect(faqInputErrors({ ...input, [field]: value })[field]).toBe(expected);
  });

  it('질문 500자·답변 8000자는 통과', () => {
    expect(faqInputErrors({ ...input, question: 'a'.repeat(500), answer: 'a'.repeat(8000) })).toEqual({});
  });
});

describe('newFaqSourceKey', () => {
  it('만든 시각(한국 시간)과 칸 번호로 키를 만들고, 키 형식을 지킨다', () => {
    const key = newFaqSourceKey(new Date('2026-12-30T15:04:05Z'), 3);
    expect(key).toBe('admin.20261231000405.3');
    expect(faqInputErrors({ ...input, sourceKey: key }).sourceKey).toBeUndefined();
  });
});

describe('trimFaqInput', () => {
  it('키·질문·답변 앞뒤 공백을 지운다', () => {
    expect(trimFaqInput({ sourceKey: ' a ', category: 'RULE', question: ' 질문 ', answer: '\n답변\n' })).toEqual({
      sourceKey: 'a',
      category: 'RULE',
      question: '질문',
      answer: '답변',
    });
  });
});

describe('안내 문구', () => {
  it.each([
    [{ added: 2, skipped: 0 }, 'FAQ 2개를 추가했어요'],
    [{ added: 1, skipped: 1 }, 'FAQ 1개를 추가했어요. 같은 FAQ 1개는 건너뛰었어요'],
    [{ added: 0, skipped: 3 }, '이미 같은 FAQ가 있어 새로 추가하지 않았어요'],
  ])('추가 결과 %o → %s', (result, expected) => {
    expect(addResultMessage(result)).toBe(expected);
  });

  it.each([
    [5, '기본 FAQ 5개를 넣었어요'],
    [0, '이미 FAQ가 있어 기본 FAQ를 넣지 않았어요'],
  ])('기본 FAQ %i개 → %s', (added, expected) => {
    expect(seedResultMessage(added)).toBe(expected);
  });

  const error = (status: number, code?: string) => new AppError({ kind: 'server', status, code });

  it.each([
    [error(409, 'UPDATE_CONFLICT'), '이미 있는 키에 다른 내용을 넣었어요. 키를 바꿔 주세요'],
    [error(400), '입력 내용을 다시 확인해 주세요'],
    [error(500), '추가하지 못했어요. 잠시 후 다시 시도해 주세요'],
    [new Error('x'), '추가하지 못했어요. 잠시 후 다시 시도해 주세요'],
  ])('추가 실패 %#', (cause, expected) => {
    expect(addFailureMessage(cause)).toBe(expected);
  });

  it.each([
    [error(404, 'NOT_FOUND_FAQ'), 'FAQ를 찾을 수 없어요'],
    [error(500), '바꾸지 못했어요. 잠시 후 다시 시도해 주세요'],
  ])('켜기·끄기 실패 %#', (cause, expected) => {
    expect(activeFailureMessage(cause)).toBe(expected);
  });
});
