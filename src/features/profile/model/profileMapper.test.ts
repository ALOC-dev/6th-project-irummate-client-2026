import { describe, expect, it } from 'vitest';

import { AppError } from '@shared/api';

import { BASIC_INFO_MESSAGES as M, type BasicInfoForm } from './basicInfoSchema';
import {
  toBasicInfoErrors,
  toBasicInfoForm,
  toDetailsCreateRequest,
  toDetailsUpdateRequest,
  type DetailsUpdateRequest,
} from './profileMapper';

const form: BasicInfoForm = {
  realName: '김이룸',
  age: '21',
  gender: 'FEMALE',
  phoneNumber: '010-1234-5678',
  studentId: '2026920000',
  department: '컴퓨터과학부',
};

describe('toBasicInfoForm', () => {
  it('서버 detail을 입력칸 값으로 바꾼다', () => {
    const detail = { ...form, age: 21 };
    expect(toBasicInfoForm(detail)).toEqual(form);
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['칸이 모두 빈 detail', { realName: null, studentId: null, age: null, gender: null, department: null, phoneNumber: null }],
    ['빈 객체', {}],
  ])('%s → null', (_name, detail) => {
    expect(toBasicInfoForm(detail)).toBeNull();
  });

  it('모르는 성별 값은 고르지 않은 것으로 둔다', () => {
    expect(toBasicInfoForm({ ...form, age: 21, gender: 'OTHER' })?.gender).toBeNull();
  });
});

describe('toDetailsCreateRequest', () => {
  it('나이는 숫자로, 이름은 앞뒤 공백을 지워 보낸다', () => {
    expect(toDetailsCreateRequest({ ...form, gender: 'FEMALE', realName: ' 김이룸 ' })).toEqual({
      realName: '김이룸',
      studentId: '2026920000',
      age: 21,
      gender: 'FEMALE',
      department: '컴퓨터과학부',
      phoneNumber: '010-1234-5678',
    });
  });

  it('전화번호 인증 ID가 있으면 함께 보낸다', () => {
    expect(toDetailsCreateRequest({ ...form, gender: 'FEMALE' }, 'id-1')).toMatchObject({ verificationId: 'id-1' });
    expect(toDetailsCreateRequest({ ...form, gender: 'FEMALE' })).not.toHaveProperty('verificationId');
  });
});

describe('toDetailsUpdateRequest', () => {
  it.each<[string, Partial<BasicInfoForm>, DetailsUpdateRequest | null]>([
    ['바뀐 것 없음', {}, null],
    ['이름 뒤 공백만 추가', { realName: '김이룸 ' }, null],
    ['나이만', { age: '22' }, { age: 22 }],
    ['전화번호·학과', { phoneNumber: '010-9999-8888', department: '수학과' }, { phoneNumber: '010-9999-8888', department: '수학과' }],
    ['성별 변경', { gender: 'MALE' }, { gender: 'MALE' }],
    ['성별과 이름 변경', { gender: 'MALE', realName: '박이룸' }, { gender: 'MALE', realName: '박이룸' }],
    ['성별을 비우면 보내지 않음', { gender: null }, null],
  ])('%s', (_name, patch, expected) => {
    expect(toDetailsUpdateRequest(form, { ...form, ...patch })).toEqual(expected);
  });

  it.each<[string, Partial<BasicInfoForm>, DetailsUpdateRequest | null]>([
    ['전화번호를 바꾸면 인증 ID를 함께', { phoneNumber: '010-9999-8888' }, { phoneNumber: '010-9999-8888', verificationId: 'id-1' }],
    ['다른 칸만 바꾸면 인증 ID 없이', { age: '22' }, { age: 22 }],
    ['바뀐 것 없음', {}, null],
  ])('인증 ID: %s', (_name, patch, expected) => {
    expect(toDetailsUpdateRequest(form, { ...form, ...patch }, 'id-1')).toEqual(expected);
  });
});

describe('toBasicInfoErrors', () => {
  it('14세 미만 오류 코드는 나이 칸 문구로', () => {
    const error = new AppError({ kind: 'validation', code: 'AGE_REQUIREMENT_NOT_MET' });
    expect(toBasicInfoErrors(error)).toEqual({ age: M.ageUnderMin });
  });

  it('다른 계정이 쓰는 번호(409)는 전화번호 칸 문구로', () => {
    const error = new AppError({ kind: 'validation', code: 'PHONE_NUMBER_ALREADY_IN_USE', status: 409 });
    expect(toBasicInfoErrors(error)).toEqual({ phoneNumber: '이미 가입에 사용된 전화번호입니다.' });
  });

  it('서버 칸 오류는 클라이언트 문구로 바꾸고, 모르는 칸은 버린다', () => {
    const error = new AppError({
      kind: 'validation',
      fieldErrors: { phoneNumber: 'phoneNumber cannot be blank.', gender: 'must be null', unknown: 'x' },
    });
    expect(toBasicInfoErrors(error)).toEqual({ phoneNumber: M.invalidValue, gender: M.invalidValue });
  });

  it('칸 오류가 없으면 빈 객체', () => {
    expect(toBasicInfoErrors(new AppError({ kind: 'server' }))).toEqual({});
  });
});
