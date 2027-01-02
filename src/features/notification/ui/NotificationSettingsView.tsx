import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';

import { paths } from '@app/router/paths';
import { useGoBack } from '@shared/lib';
import { Button, IconButton, PageHeader, Toast } from '@shared/ui';

import { usePushPreferences, useUpdatePushPreferences } from '../hooks/useNotifications';
import { notificationPreferenceDeviceOffFixture } from '../model/fixtures';
import { toNotificationPreferences, toPushPreferencesPatch } from '../model/serverNotification';
import type { NotificationPreferenceKey, NotificationPreferences } from '../model/types';
import { PreferenceRow } from './PreferenceRow';

export interface NotificationSettingsIcons {
  back: ReactNode;
  close: ReactNode;
}

export interface NotificationSettingsViewProps {
  icons: NotificationSettingsIcons;
  /** 휴대폰 설정에서 이 앱의 알림을 허용했는지. 기기 권한을 읽기 전까지는 페이지가 정한다. */
  deviceNotificationsEnabled?: boolean;
  /** "설정으로 이동": 기기 설정의 알림 화면을 연다. 열지 못하면 false(직접 열라고 안내). */
  onOpenDeviceSettings?: () => Promise<boolean>;
  /** 앱에서만: 이 기기에서 푸시를 받을지. 꺼도 서버의 일시 중단·분류별 설정과 앱 안 알림함은 그대로다. */
  deviceOptIn?: { checked: boolean; isChanging: boolean; onChange: (checked: boolean) => Promise<string | null> };
}

const ACTIVITY_ROWS: Array<{ key: NotificationPreferenceKey; label: string; hint?: string }> = [
  { key: 'chat', label: '채팅' },
  { key: 'matching', label: '매칭' },
  { key: 'mate', label: '매이트', hint: '참여·마감' },
  { key: 'dorm', label: '생활관 공지' },
];

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="bg-surface-card pb-2">
      {title ? <h2 className="m-0 px-5 pb-1.5 pt-4.5 text-body-sm font-bold text-fg-subtle">{title}</h2> : <div className="h-2" />}
      {children}
    </section>
  );
}

export function NotificationSettingsView({
  icons,
  deviceNotificationsEnabled = true,
  onOpenDeviceSettings,
  deviceOptIn,
}: NotificationSettingsViewProps) {
  const goBack = useGoBack(paths.my);
  // 기기 알림이 꺼져 있으면 받을 수 있는 알림이 없어 모두 끈 모습을 보여 준다(서버 설정은 건드리지 않음).
  const [deviceOff, setDeviceOff] = useState(notificationPreferenceDeviceOffFixture);
  const [bannerOpen, setBannerOpen] = useState(!deviceNotificationsEnabled);
  const [toast, setToast] = useState('');
  const server = usePushPreferences(deviceNotificationsEnabled);
  const update = useUpdatePushPreferences({ onError: () => setToast('설정을 바꾸지 못했어요. 다시 시도해 주세요.') });

  const loading = deviceNotificationsEnabled && !server.data;
  const preferences: NotificationPreferences = !deviceNotificationsEnabled
    ? deviceOff
    : server.data
      ? toNotificationPreferences(server.data)
      : notificationPreferenceDeviceOffFixture;

  const change = (key: NotificationPreferenceKey) => (checked: boolean) => {
    if (!deviceNotificationsEnabled) {
      setDeviceOff((current) => ({ ...current, [key]: checked }));
      return;
    }
    update.mutate(toPushPreferencesPatch(key, checked));
  };
  const paused = preferences.paused || loading;

  return (
    <main className="min-h-dvh break-keep pb-[calc(2rem+var(--safe-area-bottom))]">
      <h2 className="sr-only">MY-05 알림 설정</h2>
      <PageHeader
        title="알림 설정"
        titleSize="compact"
        align="center"
        leading={(
          <IconButton label="뒤로" variant="glass" size="sm" onClick={goBack}>
            <span className="size-5.5 text-fg-strong [&>*]:size-full">{icons.back}</span>
          </IconButton>
        )}
      />

      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-2">
        {bannerOpen ? (
          <div className="flex items-start gap-3 border-b border-border-subtle bg-surface-card py-3.5 pl-5 pr-4">
            <p className="m-0 flex-1 text-body-sm leading-normal text-fg-muted">
              휴대폰 설정에서 알림이 꺼져 있어요.<br />
              알림을 받으려면 기기 알림을 허용해 주세요.<br />
              <button type="button" className="font-bold text-fg-link underline" onClick={() => {
                  void (onOpenDeviceSettings?.() ?? Promise.resolve(false)).then((opened) => {
                    if (!opened) setToast('설정을 열지 못했어요. 휴대폰 설정에서 직접 열어 주세요');
                  });
                }}>
                설정으로 이동
              </button>
            </p>
            <IconButton label="안내 닫기" variant="ghost" className="-mt-1 size-8" onClick={() => setBannerOpen(false)}>
              <span className="size-4.5 text-fg-muted [&>*]:size-full">{icons.close}</span>
            </IconButton>
          </div>
        ) : null}

        {deviceNotificationsEnabled && server.isError ? (
          <div role="alert" className="flex items-center gap-3 bg-surface-card px-5 py-3.5">
            <p className="m-0 flex-1 text-body-sm text-fg-muted">알림 설정을 불러오지 못했어요.</p>
            <Button variant="secondary" size="sm" onClick={() => void server.refetch()}>다시 시도</Button>
          </div>
        ) : null}

        <Section>
          {deviceOptIn ? (
            <PreferenceRow
              label="이 기기에서 푸시 알림 받기"
              description="끄면 이 기기로 새 푸시 알림을 보내지 않아요. 앱 내 알림함은 그대로 이용할 수 있어요. 휴대전화 설정에서 알림 표시만 꺼도 기기 등록은 남을 수 있어요."
              checked={deviceOptIn.checked}
              // 기기 알림이 꺼져 있으면 새로 신청할 수는 없고, 이미 한 신청은 해제할 수 있다.
              disabled={deviceOptIn.isChanging || (!deviceNotificationsEnabled && !deviceOptIn.checked)}
              onChange={(checked) => void deviceOptIn.onChange(checked).then((message) => message && setToast(message))}
            />
          ) : null}
          <PreferenceRow
            label="푸시 알림 일시 중단"
            description="모든 기기에서 알림 발송을 잠시 멈춰요. 기기 등록과 토큰 갱신은 유지돼요."
            checked={preferences.paused}
            disabled={loading}
            onChange={change('paused')}
          />
          {deviceOptIn ? (
            <Link
              to={`${paths.policy('privacy')}#device-push`}
              className="mx-5 my-2 inline-block rounded-control text-body-sm font-semibold text-fg-link underline focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
            >
              기기 알림 국외 이전 및 해제 방법 보기
            </Link>
          ) : null}
        </Section>

        <Section title="활동 알림">
          {ACTIVITY_ROWS.map(({ key, label, hint }) => (
            <PreferenceRow key={key} label={label} hint={hint} checked={preferences[key]} disabled={paused} onChange={change(key)} />
          ))}
        </Section>
      </div>

      <Toast open={Boolean(toast)} onDismiss={() => setToast('')}>{toast}</Toast>
    </main>
  );
}
