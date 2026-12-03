import { introProgress, useSession } from '@features/auth';
import { Button } from '@shared/ui';

import { ScreenPlaceholder } from '../ScreenPlaceholder';
import { useAdvanceStage } from './useAdvanceStage';

// ON-03 서비스 소개. 슬라이드 내용은 구성(v1.6 문구와 IntroScene 장면 대응)을 정한 뒤 채운다.
// 그 전까지는 가입 흐름이 멈추지 않게 임시 "건너뛰기" 버튼만 둔다.
// 건너뛰면 소개 완료 표시를 남기고 단계를 다시 판정한다(기본 정보로).
export default function IntroPage() {
  const { user } = useSession();
  const advance = useAdvanceStage();

  const skip = () => {
    if (user) introProgress.markCompleted(user.id);
    void advance();
  };

  return (
    <>
      <ScreenPlaceholder screenId="ON-03" name="서비스 소개" />
      <div className="px-5 pb-[calc(16px+var(--safe-area-bottom))]">
        <Button size="lg" fullWidth onClick={skip}>
          건너뛰기
        </Button>
      </div>
    </>
  );
}
