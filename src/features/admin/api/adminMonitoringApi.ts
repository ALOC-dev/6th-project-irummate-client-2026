// 관리자 지표 API. 경로는 서버 AdminMonitoringController(getSummary·getUsers)에 맞춘다.
// 함수 이름은 사용자 목록의 getUsers와 헷갈리지 않게 Monitoring을 붙인다.
// 기간 파라미터가 없어 현재 누적 수치만 온다(기간별 추이는 첫 출시에서 뺌).
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';
import type { components } from '@shared/api/generated/schema';

import { readCount, readOptionalText, readText } from './adminApiValues';

type AdminMonitoringSummaryResponse = components['schemas']['AdminMonitoringSummaryResponseDto'];
type AdminMonitoringUsersResponse = components['schemas']['AdminMonitoringUsersResponseDto'];
type AdminMonitoringUserResponse = components['schemas']['AdminMonitoringUserResponseDto'];

export interface MonitoringSummary {
  matching: {
    heartSent: number;
    heartMatched: number;
    confirmPending: number;
    finalConfirmed: number;
    closed: number;
  };
  chat: {
    totalRooms: number;
    openRooms: number;
    closedRooms: number;
    totalMessages: number;
    messagesToday: number;
  };
  updatedAt: string | null;
}

export interface MonitoringUser {
  userId: string;
  realName: string;
  nickname: string | null;
  heartSentCount: number;
  heartReceivedCount: number;
  heartMatchedCount: number;
  finalConfirmed: boolean;
  openChatRoomCount: number;
  closedChatRoomCount: number;
}

// GET /api/admin/monitoring/summary (operationId: getSummary)
export async function getMonitoringSummary(): Promise<MonitoringSummary> {
  const response = await apiClient.get<ApiEnvelope<AdminMonitoringSummaryResponse | null>>('/api/admin/monitoring/summary');
  const data: AdminMonitoringSummaryResponse = unwrap(response.data) ?? {};
  const matching = data.matching ?? {};
  const chat = data.chat ?? {};
  return {
    matching: {
      heartSent: readCount(matching.heartSent),
      heartMatched: readCount(matching.heartMatched),
      confirmPending: readCount(matching.confirmPending),
      finalConfirmed: readCount(matching.finalConfirmed),
      closed: readCount(matching.closed),
    },
    chat: {
      totalRooms: readCount(chat.totalRooms),
      openRooms: readCount(chat.openRooms),
      closedRooms: readCount(chat.closedRooms),
      totalMessages: readCount(chat.totalMessages),
      messagesToday: readCount(chat.messagesToday),
    },
    updatedAt: readOptionalText(data.updatedAt),
  };
}

function toMonitoringUser(data: AdminMonitoringUserResponse): MonitoringUser | null {
  if (typeof data.userId !== 'string' || !data.userId) return null;
  return {
    userId: data.userId,
    realName: readText(data.realName),
    nickname: readOptionalText(data.nickname),
    heartSentCount: readCount(data.heartSentCount),
    heartReceivedCount: readCount(data.heartReceivedCount),
    heartMatchedCount: readCount(data.heartMatchedCount),
    finalConfirmed: data.finalConfirmed === true,
    openChatRoomCount: readCount(data.openChatRoomCount),
    closedChatRoomCount: readCount(data.closedChatRoomCount),
  };
}

// GET /api/admin/monitoring/users (operationId: getUsers_1). 페이지 나눔 없이 전체가 온다.
export async function getMonitoringUsers(): Promise<MonitoringUser[]> {
  const response = await apiClient.get<ApiEnvelope<AdminMonitoringUsersResponse | null>>('/api/admin/monitoring/users');
  const data: AdminMonitoringUsersResponse = unwrap(response.data) ?? {};
  return (data.users ?? []).map(toMonitoringUser).filter((user): user is MonitoringUser => user !== null);
}
