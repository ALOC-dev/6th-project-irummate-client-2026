// 기기 토큰 API. 경로와 이름은 서버 PushDeviceController(operationId: register·disable)에 맞춘다.
import type { components } from '@shared/api/generated/schema';
import { apiClient } from '@shared/api';

export type PushDeviceRequest = components['schemas']['PushDeviceRequest'];

// PUT /api/push-tokens/{installationId}. 로그인하고 가입을 마친 사용자만 부른다. 같은 설치 번호로 다시 보내면 토큰을 바꾼다.
// 다른 계정으로 로그인해 보내면 서버가 이 설치를 그 계정에 다시 묶는다.
export async function registerPushDevice(installationId: string, request: PushDeviceRequest): Promise<void> {
  await apiClient.put(`/api/push-tokens/${encodeURIComponent(installationId)}`, request);
}

// DELETE /api/push-tokens/{installationId}. 로그아웃할 때 접근 토큰을 지우기 전에 부른다.
export async function unregisterPushDevice(installationId: string): Promise<void> {
  await apiClient.delete(`/api/push-tokens/${encodeURIComponent(installationId)}`);
}
