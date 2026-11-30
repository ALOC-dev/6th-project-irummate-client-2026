import { describe, expect, it } from 'vitest';

import {
  BASIC_INFO_MESSAGES as M,
  EMPTY_BASIC_INFO,
  isBasicInfoComplete,
  validateBasicInfo,
  type BasicInfoForm,
} from './basicInfoSchema';

const filled: BasicInfoForm = {
  realName: '김이룸',
  age: '21',
  gender: 'FEMALE',
  phoneNumber: '010-1234-5678',
  studentId: '2026920000',
  department: '컴퓨터과학부',
};

describe('validateBasicInfo 나이', () => {
  it.each<[string, string | undefined]>([
    ['', undefined],
    ['0', M.ageUnderMin],
    ['13', M.ageUnderMin],
    ['14', undefined],
    ['99', undefined],
    ['100', M.invalidValue],
    ['1.5', M.invalidValue],
  ])('%j → %j', (age, expected) => {
    expect(validateBasicInfo({ ...filled, age }).age).toBe(expected);
  });
});

describe('validateBasicInfo 학번', () => {
  it.each<[string, string | undefined]>([
    ['', undefined],
    ['2026', M.studentIdIncomplete],
    ['202692000', M.studentIdIncomplete],
    ['2026920000', undefined],
    ['20269200001', M.studentIdIncomplete],
  ])('%j → %j', (studentId, expected) => {
    expect(validateBasicInfo({ ...filled, studentId }).studentId).toBe(expected);
  });
});

describe('validateBasicInfo', () => {
  it('빈 칸에는 문구를 보이지 않는다', () => {
    expect(validateBasicInfo(EMPTY_BASIC_INFO)).toEqual({});
  });
});

describe('isBasicInfoComplete', () => {
  it.each<[string, Partial<BasicInfoForm>, boolean]>([
    ['모두 맞음', {}, true],
    ['이름이 공백뿐', { realName: '  ' }, false],
    ['나이 빈 칸', { age: '' }, false],
    ['13세', { age: '13' }, false],
    ['14세', { age: '14' }, true],
    ['99세', { age: '99' }, true],
    ['100세', { age: '100' }, false],
    ['성별 안 고름', { gender: null }, false],
    ['남성', { gender: 'MALE' }, true],
    ['전화번호 덜 입력', { phoneNumber: '010-1234-567' }, false],
    ['전화번호 가운데 3자리', { phoneNumber: '010-123-4567' }, false],
    ['011 번호', { phoneNumber: '011-1234-5678' }, false],
    ['학번 9자리', { studentId: '202692000' }, false],
    ['학과 안 고름', { department: '' }, false],
    ['목록 밖 학과', { department: '없는학과' }, false],
  ])('%s → %s', (_name, patch, expected) => {
    expect(isBasicInfoComplete({ ...filled, ...patch })).toBe(expected);
  });
});
