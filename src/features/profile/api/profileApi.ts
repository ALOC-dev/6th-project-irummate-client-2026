// 기본 정보 API. 경로와 함수 이름은 서버 UserController의 operationId에 맞춘다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';

import type { BasicInfoForm } from '../model/basicInfoSchema';
import {
  toBasicInfoForm,
  type DetailsCreateRequest,
  type DetailsUpdateRequest,
} from '../model/profileMapper';

export interface MyProfile {
  nickname: string;
  profileImageUrl: string | null;
  // 아직 기본 정보를 입력하지 않았으면 null
  basicInfo: BasicInfoForm | null;
}

// GET /api/users/me (operationId: getProfile)
export async function getProfile(): Promise<MyProfile> {
  const response = await apiClient.get<ApiEnvelope<Record<string, unknown> | null>>('/api/users/me');
  const data = unwrap(response.data) ?? {};
  return {
    nickname: typeof data.nickname === 'string' ? data.nickname : '',
    profileImageUrl: typeof data.profileImageUrl === 'string' && data.profileImageUrl ? data.profileImageUrl : null,
    basicInfo: toBasicInfoForm(data.detail),
  };
}

// POST /api/users/details (operationId: createDetails). 이미 있으면 409 DETAILS_ALREADY_EXISTS,
// 필수 동의 전이면 403 PROFILE_CONSENT_REQUIRED, 14세 미만이면 400 AGE_REQUIREMENT_NOT_MET.
export async function createDetails(request: DetailsCreateRequest): Promise<void> {
  await apiClient.post('/api/users/details', request);
}

// PATCH /api/users/details (operationId: updateDetails). 보낸 칸만 바뀐다.
export async function updateDetails(request: DetailsUpdateRequest): Promise<void> {
  await apiClient.patch('/api/users/details', request);
}

// PATCH /api/users/me (operationId: updateProfile). 닉네임만 보낸다(프로필 이미지는 그대로).
// 백엔드에 요청할 규칙: 다른 사람이 쓰는 닉네임이면 409 DUPLICATE_NICKNAME, 가입을 마친 뒤(심사 중·승인)에는 409 NICKNAME_ALREADY_SET.
export async function updateProfile(request: { nickname: string }): Promise<void> {
  await apiClient.patch('/api/users/me', request);
}

export const NICKNAME_ERROR_CODES = {
  duplicate: 'DUPLICATE_NICKNAME',
  alreadySet: 'NICKNAME_ALREADY_SET',
} as const;
