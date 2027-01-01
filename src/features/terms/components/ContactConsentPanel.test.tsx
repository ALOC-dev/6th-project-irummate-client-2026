import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import type { ContactConsent } from '../hooks/useFeatureConsents';
import { ContactConsentPanel } from './ContactConsentPanel';

const consent: ContactConsent = {
  context: {
    pairRef: 'a',
    revision: 0,
    semester: '2026-2',
    partnerId: 'mate',
    partnerNickname: '[링크](https://example.com)',
    myName: '김이룸',
    myPhone: '010-1111-2222',
    agreed: false,
    decisionId: null,
    available: false,
    canAgree: true,
  },
  isLoading: false,
  isLoadError: false,
  isChanging: false,
  errorMessage: null,
  change: vi.fn(),
  refresh: vi.fn(),
};

it('동의 전에 학기·최종 확정 상대·내 제공 정보를 이름과 값으로 보이고, 닉네임은 글자로만 그린다', () => {
  render(<ContactConsentPanel consent={consent} />);

  // 뒤에 이어지는 것은 동의서 본문의 표다.
  expect(screen.getAllByRole('term').slice(0, 3).map((item) => item.textContent)).toEqual(['학기', '최종 확정 상대', '내 제공 정보']);
  expect(screen.getAllByRole('definition').slice(0, 3).map((item) => item.textContent)).toEqual([
    '2026년 2학기',
    '[링크](https://example.com)',
    '김이룸010-1111-2222',
  ]);
  expect(screen.queryByRole('link', { name: '링크' })).not.toBeInTheDocument();
});
