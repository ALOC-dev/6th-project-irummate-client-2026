import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ListItem } from './ListItem';

describe('ListItem', () => {
  it('onClick이 있으면 버튼으로 읽히고 누르면 부른다', async () => {
    const onClick = vi.fn();
    render(<ListItem title="생활 패턴 설문 수정" subtitle="3일 전 수정" icon={<svg />} onClick={onClick} />);
    const row = screen.getByRole('button', { name: /생활 패턴 설문 수정/ });
    expect(row).toHaveTextContent('3일 전 수정');
    await userEvent.click(row);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('onClick이 없으면 버튼이 아니다', () => {
    render(<ListItem title="서비스 이용약관" chevron={false} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('서비스 이용약관')).toBeInTheDocument();
  });
});
