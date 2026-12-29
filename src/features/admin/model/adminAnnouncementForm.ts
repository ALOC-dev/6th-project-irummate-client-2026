// 관리자 공지 알림 발송 화면(AD-10)의 입력 검사·같은 요청 키·안내 문구.
import { isAppError } from '@shared/api';

import {
  ADMIN_ANNOUNCEMENT_BODY_MAX_LENGTH,
  ADMIN_ANNOUNCEMENT_MAX_RECIPIENTS,
  ADMIN_ANNOUNCEMENT_TITLE_MAX_LENGTH,
  type AdminAnnouncementAudience,
} from '../api/adminNotificationApi';

// 보내기 전 확인 창에 넘기는 내용. requestId는 보내는 쪽이 붙인다.
export interface AnnouncementDraft {
  title: string;
  body: string;
  target: AdminAnnouncementAudience;
}

export type AnnouncementField = 'title' | 'body' | 'recipients';
export type AnnouncementErrors = Partial<Record<AnnouncementField, string>>;

// 문제가 없으면 빈 객체. 서버도 같은 규칙으로 다시 검사한다.
export function announcementErrors(draft: AnnouncementDraft): AnnouncementErrors {
  const errors: AnnouncementErrors = {};
  if (!draft.title.trim()) errors.title = '제목을 적어 주세요';
  else if (draft.title.length > ADMIN_ANNOUNCEMENT_TITLE_MAX_LENGTH) {
    errors.title = `제목은 ${ADMIN_ANNOUNCEMENT_TITLE_MAX_LENGTH}자까지 적을 수 있어요`;
  }
  if (!draft.body.trim()) errors.body = '내용을 적어 주세요';
  else if (draft.body.length > ADMIN_ANNOUNCEMENT_BODY_MAX_LENGTH) {
    errors.body = `내용은 ${ADMIN_ANNOUNCEMENT_BODY_MAX_LENGTH}자까지 적을 수 있어요`;
  }
  if (draft.target.audience === 'SELECTED') {
    const count = draft.target.recipientIds.length;
    if (count === 0) errors.recipients = '받을 사용자를 골라 주세요';
    else if (count > ADMIN_ANNOUNCEMENT_MAX_RECIPIENTS) {
      errors.recipients = `한 번에 ${ADMIN_ANNOUNCEMENT_MAX_RECIPIENTS.toLocaleString('ko-KR')}명까지 보낼 수 있어요`;
    }
  }
  return errors;
}

export function trimAnnouncementDraft(draft: AnnouncementDraft): AnnouncementDraft {
  return { ...draft, title: draft.title.trim(), body: draft.body.trim() };
}

// 같은 내용인지 가리는 키. 내용이 같으면 앞서 만든 requestId를 다시 써서, 실패 뒤 다시 보내도 한 번만 나가게 한다.
export function announcementRequestKey(draft: AnnouncementDraft): string {
  const { title, body, target } = trimAnnouncementDraft(draft);
  const recipients = target.audience === 'SELECTED' ? [...target.recipientIds].sort() : [];
  return JSON.stringify([title, body, target.audience, recipients]);
}

// 서버가 받는 UUID v4. randomUUID가 없는 오래된 WebView에서는 같은 모양을 직접 만든다.
export function newAnnouncementRequestId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function announcementTargetLabel(target: AdminAnnouncementAudience): string {
  return target.audience === 'ALL' ? '가입한 사용자 모두' : `고른 사용자 ${target.recipientIds.length.toLocaleString('ko-KR')}명`;
}

// 발송 실패 안내. 같은 내용으로 다시 보내면 같은 requestId를 쓰므로 두 번 나가지 않는다.
export function publishFailureMessage(error: unknown): string {
  if (isAppError(error) && error.status === 400) return '입력 내용을 다시 확인해 주세요';
  return '보내지 못했어요. 다시 보내도 두 번 나가지 않아요';
}
