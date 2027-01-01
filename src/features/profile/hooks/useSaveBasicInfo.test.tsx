import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { fail } from '@test/msw/handlers/envelope';
import { addMswPhoneNumberInUse, markMswPhoneVerified } from '@test/msw/handlers/phoneVerification';
import { mswUserDetail } from '@test/msw/handlers/profile';
import { getSessionScenario, setSessionScenario, type SessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';

import { BASIC_INFO_MESSAGES as M, type BasicInfoForm } from '../model/basicInfoSchema';
import { PHONE_VERIFICATION_MESSAGES } from '../model/phoneVerification';
import { useMyProfile } from './useMyProfile';
import { useSaveBasicInfo, type UseSaveBasicInfoOptions } from './useSaveBasicInfo';

const form: BasicInfoForm = {
  realName: '김이룸',
  age: '21',
  gender: 'FEMALE',
  phoneNumber: '010-1234-5678',
  studentId: '2026920000',
  department: '컴퓨터과학부',
};

const saved: BasicInfoForm = { ...mswUserDetail, age: String(mswUserDetail.age), gender: 'FEMALE' };

interface Sent {
  method: string;
  body: unknown;
}

// 로그인된 상태 흉내: 통신 계층이 MSW 접근 토큰을 붙이게 한다(auth feature 없이).
function setup(scenario: SessionScenario, options: Omit<UseSaveBasicInfoOptions, 'onSaved'>) {
  registerAuthHandlers({
    getAccessToken: () => mswAccessToken,
    setAccessToken: () => {},
    clearAccessToken: () => {},
    onAuthExpired: () => {},
    onTokenRefreshed: () => {},
  });
  setSessionScenario(scenario);
  // 화면에서 전화번호 문자 인증을 마친 상황. 가짜 서버는 인증 ID가 맞아야 번호를 저장한다.
  const verificationId = markMswPhoneVerified(form.phoneNumber);
  const sent: Sent[] = [];
  server.events.on('request:start', async ({ request }) => {
    if (request.url.includes('/api/users/details')) {
      sent.push({ method: request.method, body: await request.clone().json() });
    }
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const onSaved = vi.fn(() => Promise.resolve());
  const view = renderHook(() => useSaveBasicInfo({ ...options, onSaved }), { wrapper });
  return { ...view, onSaved, sent, queryClient, wrapper, verificationId };
}

afterEach(() => {
  server.events.removeAllListeners('request:start');
});

describe('useSaveBasicInfo', () => {
  it('처음 등록은 POST로 보내고 onSaved를 부른다', async () => {
    const { result, onSaved, sent, verificationId } = setup({ session: 'onboarding', stage: 'profile' }, { initial: null });

    await act(() => result.current.save(form, verificationId));

    expect(sent).toEqual([{ method: 'POST', body: { ...form, age: 21, verificationId } }]);
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBeNull();
    // 기본 정보 다음은 기숙사 인증 단계다.
    expect(getSessionScenario()).toEqual({ session: 'onboarding', stage: 'certification' });
  });

  it('덜 채운 값은 요청을 보내지 않는다', async () => {
    const { result, onSaved, sent } = setup({ session: 'onboarding', stage: 'profile' }, { initial: null });

    await act(() => result.current.save({ ...form, studentId: '2026' }));

    expect(sent).toHaveLength(0);
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('인증 단계에서 돌아와 고치면 바뀐 칸만 PATCH로 보내고, 성별도 보낸다', async () => {
    const { result, onSaved, sent } = setup(
      { session: 'onboarding', stage: 'certification' },
      { initial: saved },
    );

    await act(() => result.current.save({ ...saved, gender: 'MALE', age: '22' }));

    expect(sent).toEqual([{ method: 'PATCH', body: { age: 22, gender: 'MALE' } }]);
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('고치러 와서 번호를 바꾸면 인증 ID를 함께 PATCH로 보낸다', async () => {
    const { result, onSaved, sent, verificationId } = setup(
      { session: 'onboarding', stage: 'certification' },
      { initial: saved },
    );

    await act(() => result.current.save({ ...saved, phoneNumber: form.phoneNumber }, verificationId));

    expect(sent).toEqual([{ method: 'PATCH', body: { phoneNumber: form.phoneNumber, verificationId } }]);
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('번호를 바꾸지 않은 수정에는 인증 ID를 보내지 않는다', async () => {
    const { result, sent } = setup({ session: 'onboarding', stage: 'certification' }, { initial: saved });

    await act(() => result.current.save({ ...saved, age: '22' }, 'unused-id'));

    expect(sent).toEqual([{ method: 'PATCH', body: { age: 22 } }]);
  });

  it('성별을 비우면 요청을 보내지 않는다', async () => {
    const { result, onSaved, sent } = setup({ session: 'onboarding', stage: 'certification' }, { initial: saved });

    await act(() => result.current.save({ ...saved, gender: null, phoneNumber: '010-9999-8888' }));

    expect(sent).toHaveLength(0);
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('바뀐 칸이 없으면 요청 없이 onSaved만 부른다', async () => {
    const { result, onSaved, sent } = setup({ session: 'onboarding', stage: 'certification' }, { initial: saved });

    await act(() => result.current.save(saved));

    expect(sent).toHaveLength(0);
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  // 저장된 값을 못 불러왔거나 다른 기기에서 먼저 등록한 경우: 처음 등록이 409로 거절된다.
  describe('이미 등록돼 있어 처음 등록이 거절되면(409)', () => {
    const certification: SessionScenario = { session: 'onboarding', stage: 'certification' };

    it('서버 값을 다시 받아 입력한 값과 다른 칸만 PATCH로 보낸다(번호가 다르면 인증 ID도)', async () => {
      const { result, onSaved, sent, verificationId } = setup(certification, { initial: null });

      await act(() => result.current.save(form, verificationId));

      expect(sent).toEqual([
        { method: 'POST', body: { ...form, age: 21, verificationId } },
        {
          method: 'PATCH',
          body: { realName: form.realName, phoneNumber: form.phoneNumber, verificationId, studentId: form.studentId },
        },
      ]);
      expect(result.current.error).toBeNull();
      expect(onSaved).toHaveBeenCalledTimes(1);
    });

    it('서버 값과 같으면 PATCH 없이 onSaved를 부른다', async () => {
      const { result, onSaved, sent } = setup(certification, { initial: null });

      await act(() => result.current.save(saved));

      expect(sent.map((request) => request.method)).toEqual(['POST']);
      expect(result.current.error).toBeNull();
      expect(onSaved).toHaveBeenCalledTimes(1);
    });

    it('서버 값을 다시 받지 못하면 성공으로 넘기지 않고 오류로 남긴다', async () => {
      const { result, onSaved, sent } = setup(certification, { initial: null });
      server.use(http.get('*/api/users/me', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));

      await act(() => result.current.save(form));

      expect(sent.map((request) => request.method)).toEqual(['POST']);
      expect(result.current.error?.kind).toBe('server');
      expect(result.current.isSaving).toBe(false);
      expect(onSaved).not.toHaveBeenCalled();
    });

    it('PATCH가 막히면 그 오류를 입력칸에 보이고 성공으로 넘기지 않는다', async () => {
      const { result, onSaved } = setup(certification, { initial: null });
      server.use(http.patch('*/api/users/details', () => fail(400, 'AGE_REQUIREMENT_NOT_MET', '만 14세 이상만 가입할 수 있습니다.')));

      await act(() => result.current.save(form));

      expect(result.current.fieldErrors).toEqual({ age: M.ageUnderMin });
      expect(onSaved).not.toHaveBeenCalled();
    });
  });

  it('같은 순간에 두 번 눌러도 요청은 한 번만 나간다', async () => {
    const { result, onSaved, sent, verificationId } = setup({ session: 'onboarding', stage: 'profile' }, { initial: null });

    await act(async () => {
      await Promise.all([result.current.save(form, verificationId), result.current.save(form, verificationId)]);
    });

    expect(sent).toEqual([{ method: 'POST', body: { ...form, age: 21, verificationId } }]);
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('저장이 끝나면 다시 저장할 수 있다', async () => {
    const { result, sent } = setup({ session: 'onboarding', stage: 'certification' }, { initial: saved });

    await act(() => result.current.save({ ...saved, age: '22' }));
    await act(() => result.current.save({ ...saved, age: '23' }));

    expect(sent.map((request) => request.body)).toEqual([{ age: 22 }, { age: 23 }]);
  });

  it('전화번호 인증이 거절되면(403) 화면에 알리고, 오류는 남기지 않으며 성공으로 넘기지 않는다', async () => {
    const onPhoneVerificationRequired = vi.fn();
    const { result, onSaved } = setup(
      { session: 'onboarding', stage: 'profile' },
      { initial: null, onPhoneVerificationRequired },
    );

    await act(() => result.current.save(form, 'expired-id'));

    expect(onPhoneVerificationRequired).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBeNull();
    expect(result.current.fieldErrors).toEqual({});
    expect(result.current.isSaving).toBe(false);
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('인증한 뒤 다른 계정이 같은 번호를 먼저 저장했으면(409) 화면에 알리고, 오류는 남기지 않는다', async () => {
    const onPhoneNumberInUse = vi.fn();
    const { result, onSaved, verificationId } = setup(
      { session: 'onboarding', stage: 'profile' },
      { initial: null, onPhoneNumberInUse },
    );
    addMswPhoneNumberInUse(form.phoneNumber);

    await act(() => result.current.save(form, verificationId));

    expect(onPhoneNumberInUse).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBeNull();
    expect(result.current.fieldErrors).toEqual({});
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('409 알림을 받지 않는 화면이면 전화번호 칸 문구로 보인다', async () => {
    const { result, onSaved, verificationId } = setup({ session: 'onboarding', stage: 'profile' }, { initial: null });
    addMswPhoneNumberInUse(form.phoneNumber);

    await act(() => result.current.save(form, verificationId));

    expect(result.current.fieldErrors).toEqual({ phoneNumber: PHONE_VERIFICATION_MESSAGES.phoneInUse });
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('서버가 14세 미만으로 막으면 나이 칸 문구를 보인다', async () => {
    const { result, onSaved } = setup({ session: 'onboarding', stage: 'profile' }, { initial: null });
    server.use(
      http.post('*/api/users/details', () => fail(400, 'AGE_REQUIREMENT_NOT_MET', '만 14세 이상만 가입할 수 있습니다.')),
    );

    await act(() => result.current.save(form));

    expect(result.current.fieldErrors).toEqual({ age: M.ageUnderMin });
    expect(result.current.error?.kind).toBe('validation');
    expect(result.current.isSaving).toBe(false);
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('서버가 성별 변경을 막으면(현재 서버) 성별 칸 문구를 보인다', async () => {
    const { result, onSaved } = setup({ session: 'onboarding', stage: 'certification' }, { initial: saved });
    server.use(
      http.patch('*/api/users/details', () =>
        HttpResponse.json(
          { status: 400, code: 'INVALID_INPUT', message: '입력값이 유효하지 않습니다.', data: null, errors: [{ field: 'gender', reason: '성별은 최초 등록 후 변경할 수 없습니다.' }] },
          { status: 400 },
        ),
      ),
    );

    await act(() => result.current.save({ ...saved, gender: 'MALE' }));

    expect(result.current.fieldErrors).toEqual({ gender: M.invalidValue });
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('저장하면 내 프로필 조회를 다시 불러온다', async () => {
    const { result, wrapper, verificationId } = setup({ session: 'onboarding', stage: 'profile' }, { initial: null });
    const profile = renderHook(() => useMyProfile(), { wrapper });
    await waitFor(() => expect(profile.result.current.isSuccess).toBe(true));
    expect(profile.result.current.data?.basicInfo).toBeNull();

    await act(() => result.current.save(form, verificationId));

    await waitFor(() => expect(profile.result.current.data?.basicInfo).toEqual(saved));
  });
});
