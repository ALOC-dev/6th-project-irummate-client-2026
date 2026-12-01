// 기본 정보 입력 규칙. 화면은 값을 그대로 넘기고, 오류 문구와 "다음" 버튼 사용 가능 여부를 여기서 받는다.
// v1.6처럼 빈 칸은 오류 문구 없이 버튼만 끄고, 채웠지만 틀린 값에만 문구를 보인다.
import { isDepartment } from '../config/departments';
import { STUDENT_ID_LENGTH } from './inputFormatters';

// 서버 값과 같다(UserDetailsRequestDto.gender: MALE|FEMALE).
export type Gender = 'MALE' | 'FEMALE';

// 입력칸 값. 나이도 입력 중인 글자 그대로 둔다(빈 칸과 0을 구분하려고).
export interface BasicInfoForm {
  realName: string;
  age: string;
  gender: Gender | null;
  phoneNumber: string;
  studentId: string;
  department: string;
}

export type BasicInfoField = keyof BasicInfoForm;
export type BasicInfoErrors = Partial<Record<BasicInfoField, string>>;

export const EMPTY_BASIC_INFO: BasicInfoForm = {
  realName: '',
  age: '',
  gender: null,
  phoneNumber: '',
  studentId: '',
  department: '',
};

// 서버도 14세 미만을 막는다(AGE_REQUIREMENT_NOT_MET). 위쪽 한도는 클라이언트만 둔다.
export const MIN_AGE = 14;
export const MAX_AGE = 99;

export const BASIC_INFO_MESSAGES = {
  ageUnderMin: '14세 미만은 가입할 수 없습니다.',
  invalidValue: '올바르지 않은 값입니다',
  studentIdIncomplete: '학번 10자리를 모두 입력해 주세요',
} as const;

const PHONE_PATTERN = /^010-\d{4}-\d{4}$/;

function ageError(age: string): string | undefined {
  if (age === '') return undefined;
  const value = Number(age);
  if (!Number.isInteger(value)) return BASIC_INFO_MESSAGES.invalidValue;
  if (value < MIN_AGE) return BASIC_INFO_MESSAGES.ageUnderMin;
  if (value > MAX_AGE) return BASIC_INFO_MESSAGES.invalidValue;
  return undefined;
}

function studentIdError(studentId: string): string | undefined {
  if (studentId === '') return undefined;
  return studentId.length === STUDENT_ID_LENGTH && /^\d+$/.test(studentId)
    ? undefined
    : BASIC_INFO_MESSAGES.studentIdIncomplete;
}

// 화면에 보일 오류 문구. 빈 칸은 넣지 않는다.
export function validateBasicInfo(form: BasicInfoForm): BasicInfoErrors {
  const errors: BasicInfoErrors = {};
  const age = ageError(form.age);
  if (age) errors.age = age;
  const studentId = studentIdError(form.studentId);
  if (studentId) errors.studentId = studentId;
  return errors;
}

// 모든 칸을 채웠고 형식이 맞을 때만 true. "다음"·"저장" 버튼을 켠다.
export function isBasicInfoComplete(form: BasicInfoForm): form is BasicInfoForm & { gender: Gender } {
  return (
    form.realName.trim() !== '' &&
    form.age !== '' &&
    form.gender !== null &&
    PHONE_PATTERN.test(form.phoneNumber) &&
    form.studentId !== '' &&
    isDepartment(form.department) &&
    Object.keys(validateBasicInfo(form)).length === 0
  );
}
