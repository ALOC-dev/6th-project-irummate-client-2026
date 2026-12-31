import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Button } from '../Button/Button';
import { StepFormLayout } from '../StepFormLayout/StepFormLayout';

import { BottomSheet } from './BottomSheet';

describe('BottomSheet', () => {
  it('제목과 내용을 보여주고 닫기 동작을 전달한다', async () => {
    const onClose = vi.fn();
    render(<BottomSheet open title="모집 상세" onClose={onClose}>내용</BottomSheet>);
    expect(screen.getByRole('dialog', { name: '모집 상세' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '닫기' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('Esc와 바깥(오버레이) 누르기로 닫는다', async () => {
    const onClose = vi.fn();
    render(<BottomSheet open title="모집 상세" onClose={onClose}>내용</BottomSheet>);
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: '시트 닫기' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('열린 동안 본문 스크롤을 잠그고, 닫히면 되돌린다', () => {
    const { rerender } = render(<BottomSheet open title="모집 상세" onClose={() => {}}>내용</BottomSheet>);
    expect(document.body.style.overflow).toBe('hidden');
    rerender(<BottomSheet open={false} title="모집 상세" onClose={() => {}}>내용</BottomSheet>);
    expect(document.body.style.overflow).toBe('');
  });

  // 회귀(ON-06): 시트를 StepFormLayout 본문 안에서 열면 하단 제출 버튼이 시트 위에 그려져 '좋아요'가 '다음'으로 눌렸다.
  it('폼 레이아웃 안에서 열어도 document.body 바로 아래에 그리고, 시트 버튼은 폼을 제출하지 않는다', async () => {
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    const onConfirm = vi.fn();
    render(
      <StepFormLayout title="닉네임" onSubmit={onSubmit} footer={<Button type="submit">다음</Button>}>
        <BottomSheet open title="정할까요?" onClose={() => {}} footer={<Button onClick={onConfirm}>좋아요</Button>}>
          내용
        </BottomSheet>
      </StepFormLayout>,
    );
    const dialog = screen.getByRole('dialog', { name: '정할까요?' });
    const layer = dialog.closest('[role="presentation"]');
    expect(layer?.parentElement).toBe(document.body);
    expect(dialog.closest('form')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: '좋아요' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
