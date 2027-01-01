import { useCallback, useEffect, useReducer, useRef, useState } from 'react';

import { AppError, isAppError } from '@shared/api';
import { appLifecycle, smsComposer } from '@shared/platform';

import { confirmPhoneVerification, startPhoneVerification } from '../api/phoneVerificationApi';
import {
  canConfirmAt,
  INITIAL_PHONE_VERIFICATION,
  phoneVerificationReducer,
  toConfirmErrorMessage,
  toPhoneVerificationView,
  toStartErrorMessage,
  type PhoneVerificationChallenge,
  type PhoneVerificationCheckTrigger,
  type PhoneVerificationInvalidReason,
  type PhoneVerificationView,
} from '../model/phoneVerification';

export interface UsePhoneVerificationOptions {
  // 지금 전화번호 칸 값
  phoneNumber: string;
  // 서버에 저장된 번호(가입 중 기본 정보를 고치러 온 경우). 같은 번호면 다시 인증하지 않는다.
  savedPhoneNumber: string | null;
}

export interface PhoneVerification {
  view: PhoneVerificationView;
  // 인증 시작 → 문자 앱 열기
  start(): Promise<void>;
  // 받은 번호·본문으로 문자 앱 열기(카드의 "문자 보내기")
  openSms(): void;
  // 서버에 문자가 왔는지 확인
  confirm(): Promise<void>;
  // 저장이 거절됐을 때: 완료 표시를 지우고 까닭에 맞는 문구를 보인다.
  // 403 PHONE_VERIFICATION_REQUIRED면 'required'(기본값, 다시 인증), 409 PHONE_NUMBER_ALREADY_IN_USE면 'phoneInUse'(번호를 바꿔야 함)
  invalidate(reason?: PhoneVerificationInvalidReason): void;
  // 저장 성공 뒤: 인증 ID는 서버에서 한 번만 쓰이므로 지운다.
  clear(): void;
}

function toAppError(caught: unknown): AppError {
  return isAppError(caught) ? caught : new AppError({ kind: 'server' });
}

function openSmsApp(challenge: PhoneVerificationChallenge): void {
  smsComposer.open({ to: challenge.recipient, body: challenge.messageBody });
}

// 전화번호 문자 인증(OCTOMO): 시작하면 받는 번호·본문이 채워진 문자 앱을 열고,
// 앱으로 돌아오면 한 번 자동으로 확인한다. 그 뒤로는 사용자가 "인증 확인"을 눌러 다시 확인한다(반복 조회하지 않는다).
// 전화번호를 고치면 인증 결과는 그 번호에 맞지 않으므로 처음 상태로 보인다(toPhoneVerificationView).
export function usePhoneVerification({ phoneNumber, savedPhoneNumber }: UsePhoneVerificationOptions): PhoneVerification {
  const [state, dispatch] = useReducer(phoneVerificationReducer, INITIAL_PHONE_VERIFICATION);
  const [now, setNow] = useState(() => Date.now());
  // 같은 렌더 안에서 두 번 눌러도 요청을 한 번만 보낸다. 상태(step)는 다음 렌더에야 바뀐다.
  const inFlight = useRef(false);
  // 문자 앱을 열었고 아직 돌아오지 않았음. 돌아오면 한 번 자동으로 확인한다.
  const awaitingReturn = useRef(false);
  // 앱 복귀 구독은 한 번만 걸고, 최신 상태는 여기서 읽는다.
  const latest = useRef({ state, phoneNumber });
  useEffect(() => {
    latest.current = { state, phoneNumber };
  });

  const view = toPhoneVerificationView({ state, phoneNumber, savedPhoneNumber, now });

  // 남은 시간과 확인 대기(5초)를 보이려고, 안내 카드가 열려 있을 때만 1초마다 시각을 새로 읽는다.
  const ticking = view.remainingSeconds !== null;
  useEffect(() => {
    if (!ticking) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [ticking]);

  const check = useCallback(async (trigger: PhoneVerificationCheckTrigger) => {
    const { state: current, phoneNumber: target } = latest.current;
    const at = Date.now();
    if (inFlight.current || !current.challenge || !canConfirmAt(current, target, at)) return;
    inFlight.current = true;
    awaitingReturn.current = false;
    dispatch({ type: 'confirmBegin', phoneNumber: target, at });
    try {
      const status = await confirmPhoneVerification(current.challenge.verificationId);
      dispatch({ type: 'confirmResult', phoneNumber: target, status, trigger });
    } catch (caught) {
      dispatch({ type: 'confirmFailure', phoneNumber: target, message: toConfirmErrorMessage(toAppError(caught)) });
    } finally {
      inFlight.current = false;
      setNow(Date.now());
    }
  }, []);

  const confirm = useCallback(() => check('button'), [check]);

  // 문자 앱에서 돌아오면(앱 복귀, 웹은 화면이 다시 보일 때) 한 번 자동으로 확인한다. 완료 표시는 서버 응답을 받은 뒤에만 한다.
  useEffect(
    () =>
      appLifecycle.onResume(() => {
        setNow(Date.now());
        if (awaitingReturn.current) void check('return');
      }),
    [check],
  );

  const start = useCallback(async () => {
    if (!view.canStart || inFlight.current) return;
    inFlight.current = true;
    const target = phoneNumber;
    dispatch({ type: 'startBegin', phoneNumber: target });
    try {
      const challenge = await startPhoneVerification(target);
      setNow(Date.now());
      dispatch({ type: 'startSuccess', phoneNumber: target, challenge });
      // 응답을 기다리는 사이 번호를 고쳤으면 문자 앱을 열지 않는다.
      if (latest.current.phoneNumber === target) {
        awaitingReturn.current = true;
        openSmsApp(challenge);
      }
    } catch (caught) {
      dispatch({ type: 'startFailure', phoneNumber: target, message: toStartErrorMessage(toAppError(caught)) });
    } finally {
      inFlight.current = false;
    }
  }, [phoneNumber, view.canStart]);

  const challenge = view.challenge;
  const openSms = useCallback(() => {
    if (!challenge) return;
    awaitingReturn.current = true;
    openSmsApp(challenge);
  }, [challenge]);

  const invalidate = useCallback((reason: PhoneVerificationInvalidReason = 'required') => {
    awaitingReturn.current = false;
    dispatch({ type: 'invalidate', phoneNumber: latest.current.phoneNumber, reason });
  }, []);

  const clear = useCallback(() => {
    awaitingReturn.current = false;
    dispatch({ type: 'clear' });
  }, []);

  return { view, start, openSms, confirm, invalidate, clear };
}
