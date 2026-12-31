import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { FilterChip } from './FilterChip';

describe('FilterChip', () => {
  it('선택 상태와 클릭을 전달한다', async () => {
    const onClick = vi.fn();
    render(<FilterChip selected onClick={onClick}>밥</FilterChip>);
    const chip = screen.getByRole('button', { name: '밥' });
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(chip);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('고르면 바탕이 차오르고, 풀면 사라진다(온보딩 선택지와 같은 움직임)', () => {
    const { container, rerender } = render(<FilterChip>밥</FilterChip>);
    const fill = container.querySelector('[data-chip-fill]');
    expect(fill).toHaveClass('opacity-0', 'scale-75');
    rerender(<FilterChip selected>밥</FilterChip>);
    expect(fill).toHaveClass('opacity-100', 'scale-100', 'bg-primary');
  });

  it('선택 바탕색을 바꿀 수 있다', () => {
    const { container } = render(<FilterChip selected selectedTone="bg-mint-600">밥</FilterChip>);
    expect(container.querySelector('[data-chip-fill]')).toHaveClass('bg-mint-600');
  });
});
