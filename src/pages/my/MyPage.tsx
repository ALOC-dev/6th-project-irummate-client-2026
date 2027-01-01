import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { paths } from '@app/router/paths';
import { useLogout, useRevalidateSession, useSession, useWithdraw } from '@features/auth';
import { useForgetFaqConsent } from '@features/chat';
import { forgetRegisteredDevice, unregisterCurrentDevice } from '@features/notification';
import { ProfileAvatarSheet, StudentIdCard, useMyProfile } from '@features/profile';
import { ReportGuideCard, ReportGuideSheet } from '@features/report';
import { roommateQueryKeys, SurveyDeletePanel, surveyDraftStorage } from '@features/roommate';
import { PrivacySettingsSheet, PUBLIC_POLICIES, PUBLIC_POLICY_KEYS, type FeatureConsentType } from '@features/terms';
import { env } from '@shared/config/env';
import { externalBrowser } from '@shared/platform';
import { GlassCard, ListItem, PageHeader, Toast } from '@shared/ui';

import { oneTimeToast } from '../oneTimeToast';
import { useQueryOverlay } from '../useQueryOverlay';
import { MyMenuIcon } from './MyMenuIcon';
import { WithdrawConfirmSheet } from './WithdrawConfirmSheet';

const MESSAGES = {
  inquiryUnavailable: '문의 창구를 준비하고 있어요',
  inquiryFailed: '오픈채팅방을 열지 못했어요',
  withdrawFailed: '탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요',
  avatarSaved: '프로필 사진을 바꿨어요',
} as const;

function MenuCard({ children }: { children: ReactNode }) {
  return (
    <GlassCard padding="none" className="divide-y divide-border-subtle px-4 py-1">
      {children}
    </GlassCard>
  );
}

// MY-01. 학생증 카드와 메뉴를 조립한다. 시트는 ?settings=privacy(개인정보 동의 관리)·?confirm=withdraw(회원탈퇴)·?guide=report(신고 방법)·
// ?edit=avatar(프로필 사진)로 연다.
// 로그아웃·탈퇴 뒤 화면 이동은 가드가 한다(비로그인 → 로그인 화면).
export default function MyPage() {
  const revalidateSession = useRevalidateSession();
  const queryClient = useQueryClient();
  const forgetFaqConsent = useForgetFaqConsent();
  const { user } = useSession();
  // 동의를 철회하면 서버만이 아니라 이 기기에 남은 것도 지운다: 쓰다 만 설문, 다른 화면이 받아 둔 추천 카드·설문.
  const forgetWithdrawn = (type: FeatureConsentType) => {
    if (type === 'SURVEY_COLLECTION') surveyDraftStorage.clear(user?.id ?? '');
    if (type === 'SURVEY_INTRO_COLLECTION') surveyDraftStorage.clearIntroduce(user?.id ?? '');
    queryClient.removeQueries({ queryKey: roommateQueryKeys.all, type: 'inactive' });
    return revalidateSession();
  };
  const navigate = useNavigate();
  const profile = useMyProfile();
  const { logout, isPending: isLoggingOut } = useLogout();
  const { withdraw, isPending: isWithdrawing } = useWithdraw();
  const settings = useQueryOverlay('settings');
  const confirm = useQueryOverlay('confirm');
  const guide = useQueryOverlay('guide');
  const edit = useQueryOverlay('edit');
  const [toast, setToast] = useState<string | null>(null);
  // 설문을 마치고 돌아오면 설문 화면이 남긴 안내를 한 번 띄운다.
  useEffect(() => {
    const message = oneTimeToast.take();
    if (message) setToast(message);
  }, []);

  const openInquiry = async () => {
    if (!env.inquiryOpenChatUrl) {
      setToast(MESSAGES.inquiryUnavailable);
      return;
    }
    try {
      await externalBrowser.open(env.inquiryOpenChatUrl);
    } catch {
      setToast(MESSAGES.inquiryFailed);
    }
  };

  // 로그아웃 전에 이 기기의 푸시 등록을 푼다(접근 토큰이 있어야 해서 먼저). 이전 계정의 알림이 이 기기에 오지 않게 한다.
  const signOut = async () => {
    await unregisterCurrentDevice();
    await logout();
  };

  const confirmWithdraw = async () => {
    try {
      await withdraw();
      // 탈퇴하면 서버가 기기 등록을 지운다. 이 기기가 기억한 값만 비운다.
      forgetRegisteredDevice();
    } catch {
      setToast(MESSAGES.withdrawFailed);
    }
  };

  return (
    <>
      <PageHeader
        title={<img src="/brand/my-wordmark-blue.png" alt="MY" className="block h-[var(--wordmark-height)] w-auto" />}
      />
      <div className="mx-auto mt-4 flex w-full max-w-[480px] flex-col gap-4 px-5 pb-[var(--bottom-nav-clearance)]">
        <ReportGuideCard onOpen={() => guide.open('report')} />
        <StudentIdCard
          basicInfo={profile.data?.basicInfo ?? null}
          nickname={profile.data?.nickname ?? ''}
          profileImageUrl={profile.data?.profileImageUrl ?? null}
          onEditAvatar={profile.data ? () => edit.open('avatar') : undefined}
        />

        <MenuCard>
          <ListItem icon={<MyMenuIcon name="survey" />} title="생활 패턴 설문 수정" onClick={() => void navigate(paths.survey, { state: { from: 'my' } })} />
          <ListItem
            icon={<MyMenuIcon name="inquiry" />}
            iconTone="sky"
            title="문의 및 신고"
            subtitle="오픈채팅방으로 연결됩니다"
            onClick={() => void openInquiry()}
          />
          <ListItem
            icon={<MyMenuIcon name="notification" />}
            iconTone="mint"
            title="알림 설정"
            onClick={() => void navigate(paths.notificationSettings)}
          />
          <ListItem
            icon={<MyMenuIcon name="blocked" />}
            iconTone="ink"
            title="차단한 사용자"
            onClick={() => void navigate(paths.blockedUsers)}
          />
        </MenuCard>

        <MenuCard>
          <ListItem title="개인정보 동의 관리" onClick={() => settings.open('privacy')} />
          {PUBLIC_POLICY_KEYS.map((key) => (
            <ListItem key={key} title={PUBLIC_POLICIES[key].title} onClick={() => void navigate(paths.policy(key))} />
          ))}
        </MenuCard>

        <MenuCard>
          <ListItem title="로그아웃" chevron={false} disabled={isLoggingOut} onClick={() => void signOut()} />
          <ListItem
            title={<span className="text-danger-pressed">회원탈퇴</span>}
            chevron={false}
            onClick={() => confirm.open('withdraw')}
          />
        </MenuCard>
      </div>

      <ReportGuideSheet open={guide.value === 'report'} onClose={guide.close} />
      <ProfileAvatarSheet
        open={edit.value === 'avatar'}
        profileImageUrl={profile.data?.profileImageUrl ?? null}
        onClose={edit.close}
        onSaved={() => setToast(MESSAGES.avatarSaved)}
      />
      <PrivacySettingsSheet
        open={settings.value === 'privacy'}
        onClose={settings.close}
        onFeatureWithdrawn={forgetWithdrawn}
        onFaqTransferChanged={forgetFaqConsent}
      >
        <SurveyDeletePanel userId={user?.id ?? ''} />
      </PrivacySettingsSheet>
      <WithdrawConfirmSheet
        open={confirm.value === 'withdraw'}
        isPending={isWithdrawing}
        onCancel={confirm.close}
        onConfirm={() => void confirmWithdraw()}
      />
      <Toast open={toast !== null} position="above-nav" onDismiss={() => setToast(null)}>
        {toast}
      </Toast>
    </>
  );
}
