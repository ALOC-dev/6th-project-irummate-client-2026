import { describe, expect, it } from 'vitest';

import { getServiceAccess, type RestrictedService, type ServiceAccess } from './serviceAccess';
import type { OnboardingStage } from './types';

describe('getServiceAccess', () => {
  it.each<[OnboardingStage | undefined, RestrictedService, ServiceAccess]>([
    ['certified', 'matching', 'open'],
    ['pending', 'matching', 'reviewing'],
    ['uncertified', 'matching', 'certificationRequired'],
    // 앱 화면을 열 수 없는 단계는 막힌 것으로 본다.
    ['certification', 'matching', 'certificationRequired'],
    [undefined, 'matching', 'certificationRequired'],
  ])('%s 단계의 %s → %s', (stage, service, expected) => {
    expect(getServiceAccess(stage, service)).toBe(expected);
  });
});
