import type { MateParticipation } from './types';

interface EstimateFeePerPersonInput {
  estimatedFee?: number;
  priceType?: 'FIXED' | 'SPLIT';
  nowParticipants: number;
  maxParticipants: number;
  participating: MateParticipation;
}

export function estimateFeePerPerson({
  estimatedFee,
  priceType,
  nowParticipants,
  maxParticipants,
  participating,
}: EstimateFeePerPersonInput) {
  if (estimatedFee === undefined) return undefined;
  // 1인 금액으로 정한 글은 인원과 관계없이 그 금액이다.
  if (priceType === 'FIXED') return estimatedFee;

  const viewerAlreadyIncluded = participating !== 'NONE';
  const participantCount = viewerAlreadyIncluded || nowParticipants >= maxParticipants
    ? nowParticipants
    : nowParticipants + 1;

  return Math.ceil(estimatedFee / Math.max(participantCount, 1));
}
