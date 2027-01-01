import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

import { paths } from '@app/router/paths';
import { useSession } from '@features/auth';
import { roommateQueryKeys, SURVEY_COPY, SurveyForm, type SurveyResult } from '@features/roommate';
import { FeatureConsentPanel, SurveyIntroConsent, useFeatureConsents } from '@features/terms';
import { StepFormLayout } from '@shared/ui';

import { oneTimeToast } from '../oneTimeToast';

// 쪽 번호(?q=)는 1부터. 읽을 수 없으면 첫 쪽.
function readStep(value: string | null): number {
  const page = Number(value ?? '1');
  return Number.isInteger(page) && page >= 1 ? page - 1 : 0;
}

// 설문 화면이 주소 기록에 직접 들고 다니는 값. React Router 내부 값(history.state.idx)에 기대지 않는다.
// from: 연 화면(매칭 탭·MY가 알려 준다), hasOrigin: 설문 앞에 앱 안 화면이 있는지, pushed: 설문이 쌓은 쪽 기록 수
interface SurveyNavState {
  from?: 'match' | 'my';
  hasOrigin: boolean;
  pushed: number;
}

function readNavState(state: unknown, isFirstEntry: boolean): SurveyNavState {
  const value = (state ?? {}) as Partial<SurveyNavState>;
  return {
    ...(value.from === 'match' || value.from === 'my' ? { from: value.from } : {}),
    // 처음 들어온 기록이면 React Router가 key를 'default'로 둔다(앱 안에서 옮겨 온 기록이 아님).
    hasOrigin: typeof value.hasOrigin === 'boolean' ? value.hasOrigin : !isFirstEntry,
    pushed: typeof value.pushed === 'number' && value.pushed >= 0 ? value.pushed : 0,
  };
}

// MY-02 생활 패턴 설문. 매칭 탭의 "설문 시작"·"설문 수정"과 MY 메뉴에서 연다.
// 쪽마다 주소 기록을 쌓아 Android 뒤로가기 버튼과 화면의 뒤로 버튼이 이전 쪽으로 간다(v1.6).
export default function SurveyEditPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useSession();
  const queryClient = useQueryClient();
  const { states, retry: refreshConsents } = useFeatureConsents();
  const [params] = useSearchParams();
  const stepIndex = readStep(params.get('q'));
  const nav = readNavState(location.state, location.key === 'default');

  // 설문을 연 화면으로 돌아간다. 쌓은 쪽 기록 + 첫 쪽 한 칸만큼 뒤로 간다.
  const leave = () => void navigate(-(nav.pushed + 1));
  // 앞 화면이 없으면(주소로 바로 열었으면) 매칭 탭으로 간다.
  const exit = () => {
    if (nav.hasOrigin) leave();
    else void navigate(paths.match, { replace: true });
  };

  const done = (result: SurveyResult) => {
    const toast = result === 'edited' ? SURVEY_COPY.editedToast : SURVEY_COPY.submittedToast;
    if (nav.from && nav.hasOrigin) {
      // 매칭 탭·MY에서 열었으면 쌓은 쪽 기록을 모두 건너뛰어 연 화면으로 돌아간다(뒤로가기로 설문이 다시 열리지 않는다).
      // 기록 뒤로 가기는 state를 실을 수 없어 안내는 한 번 읽고 지워지는 값으로 넘긴다.
      oneTimeToast.put(toast);
      leave();
      return;
    }
    void navigate(paths.match, { replace: true, state: { toast } });
  };

  return (
    <>
      <h2 className="sr-only">MY-02 생활 패턴 설문</h2>
      {/* 임시 저장을 사용자별로 나누므로 세션을 확인한 뒤 그린다(앱에서는 가드가 먼저 확인한다). */}
      {/* 설문을 읽고, 쓰고, 기기에 임시 저장하기 전에 수집·이용 동의를 받는다(ADR 0026). */}
      {user && !states?.SURVEY_COLLECTION.agreed ? (
        <StepFormLayout eyebrow="생활 패턴 설문" onBack={exit} backLabel={SURVEY_COPY.close} footer={null}>
          <FeatureConsentPanel
            types={['SURVEY_COLLECTION']}
            // 동의 전에 읽은 "설문 없음"을 비운다. 그대로 두면 이미 낸 설문이 있어도 첫 제출로 열린다.
            onAgreed={() => queryClient.removeQueries({ queryKey: roommateQueryKeys.mySurvey() })}
          />
        </StepFormLayout>
      ) : null}
      {user && states?.SURVEY_COLLECTION.agreed ? (
        <SurveyForm
          userId={user.id}
          stepIndex={stepIndex}
          onNext={(index) =>
            void navigate({ search: `?q=${index + 1}` }, { state: { ...nav, pushed: nav.pushed + 1 } satisfies SurveyNavState })
          }
          onReplace={(index) => void navigate({ search: `?q=${index + 1}` }, { replace: true, state: nav satisfies SurveyNavState })}
          onBack={() => void navigate(-1)}
          onExit={exit}
          onDone={done}
          introduceConsent={{ agreed: states.SURVEY_INTRO_COLLECTION.agreed, content: <SurveyIntroConsent /> }}
          onConsentRequired={refreshConsents}
        />
      ) : null}
    </>
  );
}
