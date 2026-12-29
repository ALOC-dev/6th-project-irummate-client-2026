import { Avatar, GlassCard, ListItem } from '@shared/ui';

import type { AdminUser } from '../api/adminUserApi';
import { ADMIN_USER_STATUS_LABELS, formatAdminDate } from '../model/adminUserDisplay';

export interface AdminUserListProps {
  users: readonly AdminUser[];
  // 넓은 화면에서 오른쪽 패널에 열린 사용자
  selectedUserId?: string;
  onSelect(userId: string): void;
}

// AD-02 사용자 목록. 이름·닉네임·이메일·가입일을 보여 주고, 정지·탈퇴 계정은 상태를 오른쪽에 표시한다.
// 사용자가 입력한 값은 글자로만 그린다(AGENTS.md XSS 규칙).
export function AdminUserList({ users, selectedUserId, onSelect }: AdminUserListProps) {
  return (
    <GlassCard padding="none" className="divide-y divide-border-subtle px-4 py-1">
      {users.map((user) => {
        const selected = user.userId === selectedUserId;
        return (
          <ListItem
            key={user.userId}
            className={selected ? 'rounded-xl bg-primary-soft' : undefined}
            leading={<Avatar name={user.realName} src={user.profileImageUrl ?? undefined} size={40} decorative />}
            title={user.nickname ? `${user.realName} (${user.nickname})` : user.realName}
            subtitle={`${user.email} · ${formatAdminDate(user.createdAt)} 가입`}
            trailing={
              user.status === 'ACTIVE' ? null : (
                <span className="shrink-0 rounded-full bg-danger-soft px-2 py-0.5 text-caption font-semibold text-danger">
                  {ADMIN_USER_STATUS_LABELS[user.status]}
                </span>
              )
            }
            onClick={() => onSelect(user.userId)}
          />
        );
      })}
    </GlassCard>
  );
}
