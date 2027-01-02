import { useEffect, useState } from 'react';
import { useBlocker } from 'react-router';

import { useReviewLogin } from '@features/auth';
import { env } from '@shared/config/env';

import type { useQueryOverlay } from '../useQueryOverlay';
import type { ReviewLoginCredentials } from './ReviewLoginSheet';
import { useStalled } from './useStalled';

// 심사용 로그인 진행 중에는 시트의 닫기 버튼·바깥 영역·Esc를 무시한다.
const ignoreClose = () => undefined;

// 로그인 화면의 "심사용 계정 로그인" 시트(ADR 0030). 출시 앱 빌드에서만 연다.
// 진행 상태와 결과는 시트가 아니라 로그인 화면이 들고 있다(시트를 닫았다 다시 열어도 같은 요청의 결과를 보임).
// 진행 중에는 닫지 못하게 하고(닫기·바깥 영역·뒤로가기), 20초가 지나면 늦어진다고 알리고 요청 취소와 닫기를 허용한다.
// 성공하면 시트를 기록 뒤로가기로 닫고, 그 뒤 어디로 갈지는 GuestGate가 가입 단계로 정한다(정지 계정은 로그인 화면에 남음).
export function useReviewLoginSheet(sheet: ReturnType<typeof useQueryOverlay>) {
  const review = useReviewLogin();
  // 성공했고 아직 시트를 닫지 않았다.
  const [succeeded, setSucceeded] = useState(false);
  // 응답이 오지 않는 요청에 묶이지 않게 한다. 20초가 지나면 요청 취소와 닫기를 허용한다.
  const stalled = useStalled(review.isLoggingIn);
  const enabled = env.showReviewLogin;
  const open = enabled && sheet.value === 'review';
  const busy = enabled && review.isLoggingIn && !stalled;

  // 시트를 새로 열면 이미 끝난 요청의 실패는 지운다. 진행 중인 요청이 있으면 그 결과를 이 시트에 보여 준다.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open && !review.isLoggingIn && review.error) review.clearError();
  }


  // Android 뒤로가기는 기록 뒤로가기라서 닫기 버튼과 따로 막는다.
  const blocker = useBlocker(({ currentLocation, nextLocation }) => busy && currentLocation.key !== nextLocation.key);
  useEffect(() => {
    if (blocker.state === 'blocked') blocker.reset();
  }, [blocker]);

  // 성공하면 심사용 시트만 닫는다. 진행 표시가 꺼진 뒤 닫는다(그 전에는 위 차단이 닫는 뒤로가기를 막는다).
  const { value, close } = sheet;
  useEffect(() => {
    if (!succeeded || busy) return;
    setSucceeded(false);
    if (value === 'review') close();
  }, [busy, close, succeeded, value]);

  const submit = (credentials: ReviewLoginCredentials) => {
    void review.login(credentials).then((user) => {
      if (user) setSucceeded(true);
    });
  };

  return {
    enabled,
    open,
    // 다른 로그인 방식을 시작할 때 부른다. 응답을 기다리던 심사용 요청의 결과를 버린다.
    abandon: review.abandon,
    sheetProps: {
      open,
      onClose: busy ? ignoreClose : sheet.close,
      onSubmit: submit,
      onAbandon: review.abandon,
      isLoggingIn: review.isLoggingIn,
      stalled,
      error: review.error,
    },
  };
}
