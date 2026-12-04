import { describe, expect, it } from 'vitest';

import { admissionYearLabel, studentMetaLabel } from './studentIdCard';

describe('admissionYearLabel', () => {
  it.each([
    ['2026920000', '26학번'],
    ['2019123456', '19학번'],
    ['2024', '24학번'],
    ['202', null],
    ['', null],
    ['ab26920000', null],
  ])('%s → %s', (studentId, expected) => {
    expect(admissionYearLabel(studentId)).toBe(expected);
  });
});

describe('studentMetaLabel', () => {
  it.each([
    ['컴퓨터과학부', '2026920000', ['컴퓨터과학부', '26학번']],
    ['컴퓨터과학부', '', ['컴퓨터과학부']],
    ['', '2026920000', ['26학번']],
    ['', '', []],
  ])('%s, %s → %o', (department, studentId, expected) => {
    expect(studentMetaLabel(department, studentId)).toEqual(expected);
  });
});
