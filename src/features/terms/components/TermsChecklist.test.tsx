import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { CONSENT_ITEMS } from '../config/terms';
import { EMPTY_AGREEMENT } from '../model/agreement';
import { PolicyDocument } from './PolicyDocument';
import { TermsChecklist } from './TermsChecklist';
import { TermsSheet } from './TermsSheet';

function renderChecklist(overrides: Partial<Parameters<typeof TermsChecklist>[0]> = {}) {
  const props = {
    items: CONSENT_ITEMS,
    state: { ...EMPTY_AGREEMENT, profileCollection: true },
    allAgreed: false,
    onToggleAll: vi.fn(),
    onToggle: vi.fn(),
    onView: vi.fn(),
    ...overrides,
  };
  render(<TermsChecklist {...props} />);
  return props;
}

describe('TermsChecklist', () => {
  it('전체 동의와 항목을 체크 상태로 알린다', () => {
    renderChecklist();

    expect(screen.getByRole('checkbox', { name: '약관 전체 동의' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('checkbox', { name: '[필수] 서비스 이용약관' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('checkbox', { name: '[필수] 개인정보 수집·이용 동의' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('checkbox', { name: '[선택] 인증 사진 AI 학습 활용 동의' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
  });

  it('줄을 누르면 토글, "보기"를 누르면 그 항목을 연다', async () => {
    const user = userEvent.setup();
    const props = renderChecklist();

    await user.click(screen.getByRole('checkbox', { name: '약관 전체 동의' }));
    await user.click(screen.getByRole('checkbox', { name: '[선택] 인증 사진 AI 학습 활용 동의' }));
    await user.click(screen.getByRole('button', { name: '서비스 이용약관 보기' }));

    expect(props.onToggleAll).toHaveBeenCalledTimes(1);
    expect(props.onToggle).toHaveBeenCalledWith('aiCertTraining');
    expect(props.onView).toHaveBeenCalledWith('termsOfService');
  });
});

describe('TermsSheet', () => {
  const tos = CONSENT_ITEMS[0];

  it('항목이 없으면 닫혀 있다', () => {
    render(<TermsSheet item={null} onClose={vi.fn()} onAgree={vi.fn()} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('약관 본문을 보여 주고 "동의"를 누르면 그 항목 키를 넘긴다', async () => {
    const user = userEvent.setup();
    const onAgree = vi.fn();
    render(<TermsSheet item={tos ?? null} onClose={vi.fn()} onAgree={onAgree} />);

    expect(screen.getByRole('dialog', { name: '서비스 이용약관' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '제1조 목적' })).toBeInTheDocument();
    expect(screen.getByText('약관 버전 2.0 · 시행일 2027년 1월 1일')).toBeInTheDocument();
    expect(screen.getByText('[가입 필수] 이룸매이트 서비스 이용약관에 동의합니다.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '동의' }));
    expect(onAgree).toHaveBeenCalledWith('termsOfService');
  });
});

describe('PolicyDocument', () => {
  it('본문이 아직 없는 문서는 자리 표시 문구만 보인다', () => {
    const ai = CONSENT_ITEMS.find((item) => item.key === 'aiCertTraining');
    if (!ai) throw new Error('AI 항목 없음');
    render(<PolicyDocument doc={ai.doc} />);

    expect(screen.getByText(/본문을 준비하고 있어요/)).toBeInTheDocument();
    expect(screen.queryByText(/시행일/)).not.toBeInTheDocument();
  });

  it('본문은 HTML로 해석하지 않고 글자로만 그린다', () => {
    const { container } = render(
      <PolicyDocument doc={{ title: '시험', body: '### 제목\n\n<b>굵게</b>' }} />,
    );
    expect(screen.getByText('<b>굵게</b>')).toBeInTheDocument();
    expect(container.querySelector('b')).toBeNull();
  });
});
