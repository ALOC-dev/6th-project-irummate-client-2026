// 관리자 공지 알림 발송 API. 경로는 서버 AdminNotificationController(/api/admin/notifications),
// 함수 이름은 서버 NotificationService.publishAnnouncement에 맞춘다(화면 경로도 /admin/announcement).
// 보낸 공지 목록·발송 결과 조회 API는 서버에 없다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';
import type { components } from '@shared/api/generated/schema';

type AdminNotificationRequest = components['schemas']['AdminNotificationRequest'];
type AcceptedResponse = components['schemas']['Accepted'];

// 서버 AdminNotificationRequest 제한
export const ADMIN_ANNOUNCEMENT_TITLE_MAX_LENGTH = 100;
export const ADMIN_ANNOUNCEMENT_BODY_MAX_LENGTH = 500;
export const ADMIN_ANNOUNCEMENT_MAX_RECIPIENTS = 1000;

// ALL: 전체 사용자, SELECTED: 고른 사용자(사용자 ID 1~1000명)
export type AdminAnnouncementAudience =
  | { audience: 'ALL' }
  | { audience: 'SELECTED'; recipientIds: readonly string[] };

export interface AdminAnnouncementInput {
  // 같은 공지가 두 번 나가지 않게 하는 키(UUID). 발송 버튼을 누를 때 한 번 만들고, 재시도 때는 같은 값을 쓴다.
  // 서버는 같은 requestId를 다시 받으면 보내지 않고 성공으로 답한다.
  requestId: string;
  target: AdminAnnouncementAudience;
  title: string;
  body: string;
}

// POST /api/admin/notifications (operationId: publish). 202: 접수만 하고 발송은 서버가 나중에 한다.
// ALL에 수신자를 넣거나 SELECTED에 수신자가 없으면 400 INVALID_INPUT.
export async function publishAnnouncement(input: AdminAnnouncementInput): Promise<string> {
  const { requestId, target, title, body } = input;
  if (target.audience === 'SELECTED') {
    const count = target.recipientIds.length;
    if (count < 1 || count > ADMIN_ANNOUNCEMENT_MAX_RECIPIENTS) throw new Error('받을 사용자는 1~1000명입니다.');
  }
  const request: AdminNotificationRequest =
    target.audience === 'ALL'
      ? { requestId, audience: 'ALL', title, body }
      : { requestId, audience: 'SELECTED', recipientIds: [...target.recipientIds], title, body };
  const response = await apiClient.post<ApiEnvelope<AcceptedResponse | null>>('/api/admin/notifications', request);
  const accepted = unwrap(response.data)?.requestId;
  return typeof accepted === 'string' && accepted ? accepted : requestId;
}
