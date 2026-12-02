import { useNavigate, useSearchParams } from 'react-router';

import { paths } from '@app/router/paths';
import { useSession } from '@features/auth';
import { SURVEY_COPY, SurveyForm, type SurveyResult } from '@features/roommate';

// 쪽 번호(?q=)는 1부터. 읽을 수 없으면 첫 쪽.
function readStep(value: string | null): number {
  const page = Number(value ?? '1');
  return Number.isInteger(page) && page >= 1 ? page - 1 : 0;
}

// MY-02 생활 패턴 설문. 매칭 탭의 "설문 시작"·"설문 수정"과 MY 메뉴에서 연다.
// 쪽마다 주소 기록을 쌓아 Android 뒤로가기 버튼과 화면의 뒤로 버튼이 이전 쪽으로 간다(v1.6).
export default function SurveyEditPage() {
  const navigate = useNavigate();
  const { user } = useSession();
  const [params] = useSearchParams();
  const stepIndex = readStep(params.get('q'));

  // 설문을 연 화면으로 돌아간다. 쌓은 쪽 기록만큼 뒤로 가고, 주소로 바로 열었으면 매칭 탭으로 간다.
  const exit = () => {
    const depth = stepIndex + 1;
    const routerIndex = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (routerIndex >= depth) void navigate(-depth);
    else void navigate(paths.match, { replace: true });
  };

  const done = (result: SurveyResult) => {
    const toast = result === 'edited' ? SURVEY_COPY.editedToast : SURVEY_COPY.submittedToast;
    void navigate(paths.match, { replace: true, state: { toast } });
  };

  return (
    <>
      <h2 className="sr-only">MY-02 생활 패턴 설문</h2>
      {/* 임시 저장을 사용자별로 나누므로 세션을 확인한 뒤 그린다(앱에서는 가드가 먼저 확인한다). */}
      {user ? (
        <SurveyForm
          userId={user.id}
          stepIndex={stepIndex}
          onNext={(index) => void navigate({ search: `?q=${index + 1}` })}
          onBack={() => void navigate(-1)}
          onExit={exit}
          onDone={done}
        />
      ) : null}
    </>
  );
}
