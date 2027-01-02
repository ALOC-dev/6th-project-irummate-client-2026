// 두 영역에서 함께 쓰는 계약 5종의 모양을 고정한다. 여기서 타입 오류가 나면 계약이 깨진 것이다.
import { describe, expectTypeOf, it } from 'vitest';

import { paths, type PolicyKey } from '@app/router/paths';
import type { PublicPolicyKey } from '@features/terms';
import { getAccessToken, useSession, type OnboardingStage, type SessionUser } from '@features/auth';
import { apiClient, AppError, type AppErrorKind } from '@shared/api';
import { externalBrowser, push, smsComposer, type SmsDraft, type Unsubscribe } from '@shared/platform';
import {
  Avatar,
  BrandIcon,
  BottomNav,
  ChoiceGroup,
  BottomSheet,
  Button,
  EmptyState,
  FilterChip,
  GlassCard,
  IconButton,
  CheckMark,
  ListItem,
  PageDots,
  PageHeader,
  PullToRefresh,
  MailButton,
  SchoolLogo,
  SnapCarousel,
  StepFormLayout,
  Switch,
  TextField,
  Toast,
  type ChoiceGroupProps,
  type IconButtonProps,
  type SnapCarouselProps,
  type SwitchProps,
  type TextFieldProps,
} from '@shared/ui';

describe('계약', () => {
  it('paths', () => {
    expectTypeOf(paths.home).toEqualTypeOf<'/home'>();
    expectTypeOf(paths.notifications).toEqualTypeOf<'/notifications'>();
    expectTypeOf(paths.chatRoom).toEqualTypeOf<(roomId: string) => string>();
    expectTypeOf(paths.matePost).parameter(0).toBeString();
    // MY 약관 문서 키: 화면 주소 키와 terms의 문서 키가 같아야 한다(ADR 0010 결정 6).
    expectTypeOf<PolicyKey>().toEqualTypeOf<'tos' | 'privacy' | 'operation'>();
    expectTypeOf<PolicyKey>().toEqualTypeOf<PublicPolicyKey>();
  });

  it('features/auth', () => {
    expectTypeOf<OnboardingStage>()
      .toEqualTypeOf<'login' | 'age' | 'terms' | 'intro' | 'profile' | 'nickname' | 'certification' | 'pending' | 'uncertified' | 'certified' | 'admin'>();
    expectTypeOf<SessionUser>()
      .toEqualTypeOf<{ id: string; nickname: string; dormRoom: string | null; stage: OnboardingStage }>();
    expectTypeOf(useSession).returns.toEqualTypeOf<{
      status: 'loading' | 'authenticated' | 'anonymous';
      user: SessionUser | null;
      startError?: 'network' | 'server';
      retry?: () => void;
    }>();
    expectTypeOf(getAccessToken).returns.toEqualTypeOf<Promise<string | null>>();
  });

  it('shared/api', () => {
    expectTypeOf<AppErrorKind>()
      .toEqualTypeOf<'network' | 'auth' | 'forbidden' | 'conflict' | 'validation' | 'server'>();
    expectTypeOf<AppError>().toMatchTypeOf<{
      kind: AppErrorKind; message: string; fieldErrors?: Record<string, string>;
    }>();
    expectTypeOf(apiClient.get).toBeFunction();
  });

  it('shared/platform', () => {
    expectTypeOf(externalBrowser.open).toEqualTypeOf<(url: string) => Promise<void>>();
    expectTypeOf(smsComposer.open).toEqualTypeOf<(draft: SmsDraft) => void>();
    expectTypeOf(push.onReceive)
      .toEqualTypeOf<(handler: (p: { type: string; targetType?: string; targetId?: string }) => void) => Unsubscribe>();
  });

  it('shared/ui', () => {
    expectTypeOf(BottomNav).toBeFunction();
    expectTypeOf(BottomSheet).toBeFunction();
    expectTypeOf(Button).toBeFunction();
    expectTypeOf(EmptyState).toBeFunction();
    expectTypeOf(FilterChip).toBeFunction();
    expectTypeOf(Avatar).toBeFunction();
    expectTypeOf(BrandIcon).toBeFunction();
    expectTypeOf(GlassCard).toBeFunction();
    expectTypeOf(IconButton).toBeFunction();
    expectTypeOf(PageHeader).toBeFunction();
    expectTypeOf(PullToRefresh).toBeFunction();
    expectTypeOf(MailButton).toBeFunction();
    expectTypeOf(Switch).toBeFunction();
    expectTypeOf(TextField).toBeFunction();
    expectTypeOf(Toast).toBeFunction();
    expectTypeOf<IconButtonProps['label']>().toBeString();
    expectTypeOf<TextFieldProps['label']>().toBeString();
    expectTypeOf<SwitchProps['onCheckedChange']>().toEqualTypeOf<(checked: boolean) => void>();
    expectTypeOf(ChoiceGroup).toBeFunction();
    expectTypeOf(StepFormLayout).toBeFunction();
    expectTypeOf(SnapCarousel).toBeFunction();
    expectTypeOf(PageDots).toBeFunction();
    expectTypeOf(ListItem).toBeFunction();
    expectTypeOf(SchoolLogo).toBeFunction();
    expectTypeOf(CheckMark).toBeFunction();
    expectTypeOf<ChoiceGroupProps<'남' | '여'>['onChange']>().toEqualTypeOf<(value: '남' | '여') => void>();
    expectTypeOf<SnapCarouselProps['onIndexChange']>().toEqualTypeOf<(index: number) => void>();
  });
});
