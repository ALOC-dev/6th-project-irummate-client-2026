// 서버 기본 정보 ↔ 입력칸 값 변환. 필드 이름은 서버(UserDetailsRequestDto·UserDetailsUpdateRequestDto)와 같다.
import type { AppError } from '@shared/api';
import type { components } from '@shared/api/generated/schema';

import { BASIC_INFO_MESSAGES, type BasicInfoErrors, type BasicInfoField, type BasicInfoForm, type Gender } from './basicInfoSchema';
import { PHONE_VERIFICATION_ERROR_CODES, PHONE_VERIFICATION_MESSAGES } from './phoneVerification';

// verificationId: 전화번호 문자 인증 ID(서버 docs/phone-verification-app-integration.md)
export type DetailsCreateRequest = components['schemas']['UserDetailsRequestDto'];
// 서버 스키마에는 검증용 값(realNameValid 등)이 섞여 있어 보내는 칸만 고른다.
export type DetailsUpdateRequest = Pick<
  components['schemas']['UserDetailsUpdateRequestDto'],
  'realName' | 'studentId' | 'age' | 'gender' | 'department' | 'phoneNumber' | 'verificationId'
>;

const FIELDS: readonly BasicInfoField[] = ['realName', 'age', 'gender', 'phoneNumber', 'studentId', 'department'];

function readString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function readGender(value: unknown): Gender | null {
  return value === 'MALE' || value === 'FEMALE' ? value : null;
}

// GET /api/users/me의 detail → 입력칸 값. 아직 입력하지 않았으면 서버가 detail을 비워 보내고, 그때 null.
export function toBasicInfoForm(detail: unknown): BasicInfoForm | null {
  if (!detail || typeof detail !== 'object') return null;
  const raw = detail as Record<string, unknown>;
  // 서버는 상세 정보가 없을 때 칸이 모두 빈 detail을 줄 수도 있다.
  if (FIELDS.every((field) => raw[field] === null || raw[field] === undefined)) return null;
  return {
    realName: readString(raw.realName),
    age: typeof raw.age === 'number' ? String(raw.age) : '',
    gender: readGender(raw.gender),
    phoneNumber: readString(raw.phoneNumber),
    studentId: readString(raw.studentId),
    department: readString(raw.department),
  };
}

// 처음 등록(POST /api/users/details). 모두 채운 값만 받는다(isBasicInfoComplete로 확인한 뒤).
// 전화번호 인증 ID가 있으면 함께 보낸다.
export function toDetailsCreateRequest(
  form: BasicInfoForm & { gender: Gender },
  verificationId: string | null = null,
): DetailsCreateRequest {
  return {
    realName: form.realName.trim(),
    studentId: form.studentId,
    age: Number(form.age),
    gender: form.gender,
    department: form.department,
    phoneNumber: form.phoneNumber,
    ...(verificationId ? { verificationId } : {}),
  };
}

// 수정(PATCH /api/users/details). 바뀐 칸만 담는다. 바뀐 것이 없으면 null(요청을 보내지 않는다).
// 수정은 가입 중 인증 단계에서 기본 정보로 돌아왔을 때만 한다(MY는 조회만). 그때는 성별도 바꿀 수 있다.
// 서버는 이름·학번·학과가 바뀌면 심사 중·승인된 인증을 만료시키므로, 같은 값은 보내지 않는다.
// 전화번호를 바꿀 때만 전화번호 인증 ID를 함께 보낸다(다른 칸만 고치면 기존 요청 그대로).
export function toDetailsUpdateRequest(
  before: BasicInfoForm,
  after: BasicInfoForm,
  verificationId: string | null = null,
): DetailsUpdateRequest | null {
  const request: DetailsUpdateRequest = {};
  const realName = after.realName.trim();
  if (realName !== before.realName.trim()) request.realName = realName;
  if (after.age !== before.age) request.age = Number(after.age);
  if (after.gender !== null && after.gender !== before.gender) request.gender = after.gender;
  if (after.phoneNumber !== before.phoneNumber) {
    request.phoneNumber = after.phoneNumber;
    if (verificationId) request.verificationId = verificationId;
  }
  if (after.studentId !== before.studentId) request.studentId = after.studentId;
  if (after.department !== before.department) request.department = after.department;
  return Object.keys(request).length > 0 ? request : null;
}

export const PROFILE_ERROR_CODES = {
  ageRequirementNotMet: 'AGE_REQUIREMENT_NOT_MET',
  detailsAlreadyExists: 'DETAILS_ALREADY_EXISTS',
  profileConsentRequired: 'PROFILE_CONSENT_REQUIRED',
} as const;

// 서버 검증 실패 → 입력칸 옆 문구. 서버 문구는 영어가 섞여 있어 그대로 보이지 않는다.
export function toBasicInfoErrors(error: AppError): BasicInfoErrors {
  if (error.code === PROFILE_ERROR_CODES.ageRequirementNotMet) return { age: BASIC_INFO_MESSAGES.ageUnderMin };
  if (error.code === PHONE_VERIFICATION_ERROR_CODES.phoneInUse) return { phoneNumber: PHONE_VERIFICATION_MESSAGES.phoneInUse };
  const errors: BasicInfoErrors = {};
  for (const field of Object.keys(error.fieldErrors ?? {})) {
    if ((FIELDS as readonly string[]).includes(field)) errors[field as BasicInfoField] = BASIC_INFO_MESSAGES.invalidValue;
  }
  return errors;
}
