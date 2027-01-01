import { useSearchParams } from 'react-router';

import { ChatIcon } from '@features/chat';
import { MateIcon } from '@features/mate-post';
import { NotificationSettingsView, useDevicePushOptIn, useDevicePushPermission } from '@features/notification';

// MY-05 알림 설정. 기기 알림 권한은 앱에서 읽는다(웹은 허용으로 봄). 기기 설정에서 바꾸고 돌아오면 다시 읽는다.
// ?device=off로 '기기 알림 꺼짐' 화면을 미리 볼 수 있다(개발용).
export default function NotificationSettingsPage() {
  const [searchParams] = useSearchParams();
  const { permission, openSettings, refresh } = useDevicePushPermission();
  const optIn = useDevicePushOptIn();
  if (permission === null) return null;
  // 아직 권한을 묻지 않은 상태(prompt)는 기기 설정에서 끈 것이 아니라, 받기를 켜면 그때 묻는다.
  const enabled = permission !== 'denied' && searchParams.get('device') !== 'off';
  return (
    <NotificationSettingsView
      // 권한이 바뀌면 안내 띠와 꺼짐 표시를 처음 상태로 다시 그린다.
      key={String(enabled)}
      deviceNotificationsEnabled={enabled}
      onOpenDeviceSettings={openSettings}
      deviceOptIn={optIn.supported ? {
        // 기기 설정에서 껐어도 신청은 남아 있으므로 켜진 채로 보여, 여기서 해제할 수 있게 한다.
        checked: optIn.value === 'on' && permission !== 'prompt',
        isChanging: optIn.isChanging,
        onChange: async (checked) => {
          if (!checked) return (await optIn.disable()) ? null : '알림은 껐어요. 등록 해제는 연결되면 마저 할게요';
          const granted = await optIn.enable();
          refresh();
          return granted ? null : '휴대폰 설정에서 알림을 허용해 주세요';
        },
      } : undefined}
      icons={{ back: <ChatIcon name="arrow-left" />, close: <MateIcon name="x" /> }}
    />
  );
}
