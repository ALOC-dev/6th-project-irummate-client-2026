import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { AdminUser } from '../api/adminUserApi';
import { AdminUserList } from './AdminUserList';

const user = (n: number, status: AdminUser['status'] = 'ACTIVE'): AdminUser => ({
  userId: `u${n}`,
  email: `u${n}@example.com`,
  nickname: n === 2 ? null : `닉${n}`,
  realName: `이름${n}`,
  gender: 'MALE',
  profileImageUrl: null,
  role: 'USER',
  status,
  createdAt: '2026-11-01T09:00:00',
});

const users = [user(1), user(2), user(3, 'BANNED')];

describe('AdminUserList 체크 모드', () => {
  it('줄을 누르면 체크가 바뀌고, 상태 표시는 그대로 보인다', async () => {
    const onChange = vi.fn();
    render(<AdminUserList users={users} checked={{ ids: new Set(['u1']), full: false, onChange }} />);
    expect(screen.getByRole('checkbox', { name: '이름1 (닉1)' })).toBeChecked();
    expect(screen.getByText('정지')).toBeInTheDocument();
    await userEvent.click(screen.getByText('이름2'));
    expect(onChange).toHaveBeenLastCalledWith('u2', true);
    await userEvent.click(screen.getByRole('checkbox', { name: '이름1 (닉1)' }));
    expect(onChange).toHaveBeenLastCalledWith('u1', false);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('최대 인원을 채우면 체크하지 않은 줄만 막는다', async () => {
    const onChange = vi.fn();
    render(<AdminUserList users={users} checked={{ ids: new Set(['u1']), full: true, onChange }} />);
    expect(screen.getByRole('checkbox', { name: '이름1 (닉1)' })).toBeEnabled();
    expect(screen.getByRole('checkbox', { name: '이름2' })).toBeDisabled();
    await userEvent.click(screen.getByText('이름2'));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('AdminUserList 기본 모드', () => {
  it('줄을 누르면 그 사용자를 고른다', async () => {
    const onSelect = vi.fn();
    render(<AdminUserList users={users} onSelect={onSelect} />);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /^이름2/ }));
    expect(onSelect).toHaveBeenCalledWith('u2');
  });
});
