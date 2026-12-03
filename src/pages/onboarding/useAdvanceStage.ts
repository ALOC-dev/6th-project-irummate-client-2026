import { useCallback } from 'react';
import { useNavigate } from 'react-router';

import { paths } from '@app/router/paths';
import { useRevalidateSession } from '@features/auth';

// 가입 화면은 다음 화면을 직접 정하지 않는다. 제출이 끝나면 세션을 다시 확인하고 첫 화면('/')으로 보내,
// 다시 판정한 가입 단계가 갈 곳을 정하게 한다. 히스토리를 대체해 뒤로가기로 끝낸 단계에 돌아오지 않게 한다.
export function useAdvanceStage(): () => Promise<void> {
  const revalidate = useRevalidateSession();
  const navigate = useNavigate();
  return useCallback(async () => {
    await revalidate();
    void navigate(paths.entry, { replace: true });
  }, [navigate, revalidate]);
}
