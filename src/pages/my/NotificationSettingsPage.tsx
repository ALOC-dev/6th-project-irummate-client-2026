import { useSearchParams } from 'react-router';

import { ChatIcon } from '@features/chat';
import { MateIcon } from '@features/mate-post';
import { NotificationSettingsView, useDevicePushPermission } from '@features/notification';

// MY-05 알림 설정. 기기 알림 권한은 앱에서 읽는다(웹은 허용으로 봄). 기기 설정에서 바꾸고 돌아오면 다시 읽는다.
// ?device=off로 '기기 알림 꺼짐' 화면을 미리 볼 수 있다(개발용).
export default function NotificationSettingsPage() {
  const [searchParams] = useSearchParams();
  const { permission, openSettings } = useDevicePushPermission();
  if (permission === null) return null;
  const enabled = permission === 'granted' && searchParams.get('device') !== 'off';
  return (
    <NotificationSettingsView
      // 권한이 바뀌면 안내 띠와 꺼짐 표시를 처음 상태로 다시 그린다.
      key={String(enabled)}
      deviceNotificationsEnabled={enabled}
      onOpenDeviceSettings={openSettings}
      icons={{ back: <ChatIcon name="arrow-left" />, close: <MateIcon name="x" /> }}
    />
  );
}
