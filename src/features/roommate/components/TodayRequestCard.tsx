import { useState } from 'react';

import { isAppError } from '@shared/api';
import { Button, GlassCard } from '@shared/ui';

import { MATCHING_ERROR_CODES } from '../api/matchingApi';
import { MATCH_COPY } from '../config/matchCopy';
import { useRequestTodayMatch } from '../hooks/useMatchActions';
import { RoommateIcon } from './RoommateIcon';

// 오늘의 추천을 아직 받지 않았을 때 카드 자리에 보인다. 사용자가 직접 눌러야 추천한다(하루 한 번).
// 이미 받았으면(409) 훅이 목록을 다시 받아 카드로 바뀐다(여기서는 메시지만 지운다). 추천할 사람이 없으면(404) 안내를 보인다.
export function TodayRequestCard() {
  const request = useRequestTodayMatch();
  const [message, setMessage] = useState<string | null>(null);

  const onRequest = () => {
    setMessage(null);
    request.mutate(undefined, {
      onError: (error) => {
        if (isAppError(error) && error.code === MATCHING_ERROR_CODES.candidateNotFound) {
          setMessage(MATCH_COPY.requestNoCandidate);
        } else if (isAppError(error) && error.code === MATCHING_ERROR_CODES.alreadyRecommendedToday) {
          setMessage(null);
        } else {
          setMessage(isAppError(error) ? error.message : MATCH_COPY.errorDescription);
        }
      },
    });
  };

  return (
    <GlassCard className="flex flex-col items-center px-5 py-8 text-center">
      <span className="flex size-14 items-center justify-center rounded-pill bg-primary-soft text-fg-brand">
        <RoommateIcon name="sparkles" className="size-7" />
      </span>
      <h3 className="m-0 mt-4 text-title-3 font-bold text-fg-strong">{MATCH_COPY.requestTitle}</h3>
      <p className="m-0 mt-2 text-body-sm text-fg-muted">{MATCH_COPY.requestDescription}</p>
      <Button className="mt-5" fullWidth loading={request.isPending} loadingLabel="추천을 받는 중" onClick={onRequest}>
        {MATCH_COPY.requestButton}
      </Button>
      {message ? (
        <p role="alert" className="m-0 mt-3 text-body-sm text-danger">
          {message}
        </p>
      ) : null}
    </GlassCard>
  );
}
