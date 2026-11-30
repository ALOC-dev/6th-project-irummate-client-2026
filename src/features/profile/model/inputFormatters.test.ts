import { describe, expect, it } from 'vitest';

import { formatAge, formatName, formatPhoneNumber, formatStudentId } from './inputFormatters';

describe('formatPhoneNumber', () => {
  it.each([
    ['', ''],
    ['010', '010'],
    ['0101', '010-1'],
    ['0101234', '010-1234'],
    ['01012345', '010-1234-5'],
    ['01012345678', '010-1234-5678'],
    ['010-1234-5678', '010-1234-5678'],
    ['010 1234 5678', '010-1234-5678'],
    ['010123456789', '010-1234-5678'],
    ['abc', ''],
  ])('%j → %j', (input, expected) => {
    expect(formatPhoneNumber(input)).toBe(expected);
  });
});

describe('formatAge', () => {
  it.each([
    ['', ''],
    ['2', '2'],
    ['21', '21'],
    ['123', '12'],
    ['2a1', '21'],
    ['-5', '5'],
  ])('%j → %j', (input, expected) => {
    expect(formatAge(input)).toBe(expected);
  });
});

describe('formatStudentId', () => {
  it.each([
    ['2026', '2026'],
    ['2026920000', '2026920000'],
    ['20269200001', '2026920000'],
    ['2026-92', '202692'],
  ])('%j → %j', (input, expected) => {
    expect(formatStudentId(input)).toBe(expected);
  });
});

describe('formatName', () => {
  it('20자까지만 남긴다', () => {
    expect(formatName('가'.repeat(21))).toBe('가'.repeat(20));
    expect(formatName('김이룸')).toBe('김이룸');
  });
});
