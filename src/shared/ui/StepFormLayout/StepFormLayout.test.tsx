import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { StepFormLayout } from './StepFormLayout';

describe('StepFormLayout', () => {
  it('단계·제목·하단 버튼을 그리고 뒤로를 부른다', async () => {
    const onBack = vi.fn();
    render(
      <StepFormLayout step={{ current: 1, total: 2 }} eyebrow="기본 정보" title="본인 정보를 알려주세요" onBack={onBack} footer={<button type="button">다음</button>}>
        <input aria-label="실명" />
      </StepFormLayout>,
    );
    expect(screen.getByRole('heading', { level: 1, name: '본인 정보를 알려주세요' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '진행 단계' })).toHaveAttribute('aria-valuetext', '2단계 중 1단계');
    expect(screen.getByRole('button', { name: '다음' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '뒤로' }));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('제목이 없으면 머리말을 h1으로 그린다', () => {
    render(
      <StepFormLayout eyebrow="닉네임" description="한 번 정하면 변경할 수 없어요." footer={<button type="button">다음</button>}>
        <p>본문</p>
      </StepFormLayout>,
    );
    expect(screen.getByRole('heading', { level: 1, name: '닉네임' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading')).toHaveLength(1);
  });

  it('onSubmit이 있으면 하단 제출 버튼으로 제출한다', async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <StepFormLayout title="설문 수정" onSubmit={onSubmit} footer={<button type="submit">저장</button>}>
        <p>본문</p>
      </StepFormLayout>,
    );
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  // jsdom은 배치를 계산하지 않아 높이는 볼 수 없다. 남은 높이를 채우는 클래스가 켜질 때만 붙는지만 본다.
  it.each([
    [true, true],
    [false, false],
  ])('fillBody=%s이면 본문이 남은 높이를 채운다: %s', (fillBody, fills) => {
    render(
      <StepFormLayout title="닉네임" fillBody={fillBody} footer={<button type="button">다음</button>}>
        <p>본문</p>
      </StepFormLayout>,
    );
    const body = screen.getByText('본문').parentElement;
    expect(body?.classList.contains('flex-1')).toBe(fills);
    expect(body?.parentElement?.classList.contains('flex-col')).toBe(fills);
  });
});
