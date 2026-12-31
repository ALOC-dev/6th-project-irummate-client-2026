import { useMutation } from '@tanstack/react-query';

import { publishAnnouncement, type AdminAnnouncementInput } from '../api/adminNotificationApi';
import { trimAnnouncementDraft } from '../model/adminAnnouncementForm';

// AD-10 공지 알림 발송. 서버는 접수만 하고 나중에 보낸다. 보낸 목록 API가 없어 다시 읽을 것이 없다.
export function usePublishAnnouncement() {
  return useMutation({
    mutationFn: ({ requestId, ...draft }: AdminAnnouncementInput) =>
      publishAnnouncement({ requestId, ...trimAnnouncementDraft(draft) }),
  });
}
