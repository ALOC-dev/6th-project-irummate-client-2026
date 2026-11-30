import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { fail } from '@test/msw/handlers/envelope';
import { mswUserDetail } from '@test/msw/handlers/profile';
import { getSessionScenario, setSessionScenario, type SessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';

import { BASIC_INFO_MESSAGES as M, type BasicInfoForm } from '../model/basicInfoSchema';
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
  return { ...view, onSaved, sent, queryClient, wrapper };
}

afterEach(() => {
  server.events.removeAllListeners('request:start');
});

describe('useSaveBasicInfo', () => {
  it('처음 등록은 POST로 보내고 onSaved를 부른다', async () => {
    const { result, onSaved, sent } = setup({ session: 'onboarding', stage: 'profile' }, { initial: null, genderEditable: true });

    await act(() => result.current.save(form));

    expect(sent).toEqual([{ method: 'POST', body: { ...form, age: 21 } }]);
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBeNull();
    expect(getSessionScenario()).toEqual({ session: 'onboarding', stage: 'certification' });
  });

  it('덜 채운 값은 요청을 보내지 않는다', async () => {
    const { result, onSaved, sent } = setup({ session: 'onboarding', stage: 'profile' }, { initial: null, genderEditable: true });

    await act(() => result.current.save({ ...form, studentId: '2026' }));

    expect(sent).toHaveLength(0);
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('가입 중 돌아와 고치면 바뀐 칸만 PATCH로 보내고, 성별도 보낸다', async () => {
    const { result, onSaved, sent } = setup(
      { session: 'onboarding', stage: 'certification' },
      { initial: saved, genderEditable: true },
    );

    await act(() => result.current.save({ ...saved, gender: 'MALE', age: '22' }));

    expect(sent).toEqual([{ method: 'PATCH', body: { age: 22, gender: 'MALE' } }]);
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('MY에서는 성별이 바뀌어 있어도 보내지 않는다', async () => {
    const { result, sent } = setup({ session: 'certified' }, { initial: saved, genderEditable: false });

    await act(() => result.current.save({ ...saved, gender: 'MALE', phoneNumber: '010-9999-8888' }));

    expect(sent).toEqual([{ method: 'PATCH', body: { phoneNumber: '010-9999-8888' } }]);
  });

  it('바뀐 칸이 없으면 요청 없이 onSaved만 부른다', async () => {
    const { result, onSaved, sent } = setup({ session: 'certified' }, { initial: saved, genderEditable: false });

    await act(() => result.current.save(saved));

    expect(sent).toHaveLength(0);
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('이미 등록된 사용자(409)는 오류 없이 onSaved를 부른다', async () => {
    const { result, onSaved } = setup({ session: 'onboarding', stage: 'certification' }, { initial: null, genderEditable: true });

    await act(() => result.current.save(form));

    expect(result.current.error).toBeNull();
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('서버가 14세 미만으로 막으면 나이 칸 문구를 보인다', async () => {
    const { result, onSaved } = setup({ session: 'onboarding', stage: 'profile' }, { initial: null, genderEditable: true });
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
    const { result, onSaved } = setup({ session: 'onboarding', stage: 'certification' }, { initial: saved, genderEditable: true });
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
    const { result, wrapper } = setup({ session: 'onboarding', stage: 'profile' }, { initial: null, genderEditable: true });
    const profile = renderHook(() => useMyProfile(), { wrapper });
    await waitFor(() => expect(profile.result.current.isSuccess).toBe(true));
    expect(profile.result.current.data?.basicInfo).toBeNull();

    await act(() => result.current.save(form));

    await waitFor(() => expect(profile.result.current.data?.basicInfo).toEqual(saved));
  });
});
