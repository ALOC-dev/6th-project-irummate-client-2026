import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Switch } from '../Switch/Switch';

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

  it('trailing의 Switch를 누르면 스위치만 바뀌고 줄 동작은 부르지 않는다', async () => {
    const onClick = vi.fn();
    const onCheckedChange = vi.fn();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ListItem
        title="채팅 알림"
        onClick={onClick}
        chevron={false}
        trailing={<Switch checked={false} onCheckedChange={onCheckedChange} label="채팅 알림" />}
      />,
    );
    await userEvent.click(screen.getByRole('switch', { name: '채팅 알림' }));
    expect(onCheckedChange).toHaveBeenCalledOnce();
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /채팅 알림/ })).not.toContainElement(screen.getByRole('switch'));
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
