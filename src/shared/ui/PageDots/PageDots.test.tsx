import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PageDots } from './PageDots';

describe('PageDots', () => {
  it('현재 장을 알리고 점을 누르면 번호를 전달한다', async () => {
    const onSelect = vi.fn();
    render(<PageDots label="서비스 소개" count={4} index={1} onSelect={onSelect} />);
    expect(screen.getByRole('button', { name: '4장 중 2번째로 이동' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText('서비스 소개 4장 중 2번째')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '4장 중 4번째로 이동' }));
    expect(onSelect).toHaveBeenCalledWith(3);
  });

  it('onSelect가 없으면 버튼을 만들지 않는다', () => {
    render(<PageDots label="오늘의 추천" count={3} index={0} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});
