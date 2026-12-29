// 관리자 모집글 API. 경로는 서버 AdminRecruitmentController(/api/admin/recruitments), 함수 이름은 그 메서드(hide)에 대상을 붙인다.
// 신고 상세에서 신고한 곳이 모집글(sourceType RECRUITMENT)이면 sourceId가 모집글 공개 ID(UUID)라 그대로 넘긴다.
import { apiClient } from '@shared/api';

export const ADMIN_RECRUITMENT_ERROR_CODES = {
  recruitmentNotFound: 'RECRUITMENT_NOT_FOUND',
} as const;

// PATCH /api/admin/recruitments/{recruitmentId}/hide (operationId: hide). 204, 응답 본문 없음.
// 모집글을 비공개로 바꾸고 연결된 모집 채팅방을 닫는다. 이미 숨긴 글은 바꾸지 않고 성공으로 답한다.
// 없는 글은 404 RECRUITMENT_NOT_FOUND, UUID가 아니면 400.
export async function hideRecruitment(recruitmentId: string): Promise<void> {
  await apiClient.patch(`/api/admin/recruitments/${encodeURIComponent(recruitmentId)}/hide`);
}
