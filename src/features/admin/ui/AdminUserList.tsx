import { profileAvatarSrc } from '@shared/lib';
import { Avatar, CheckMark, GlassCard, ListItem } from '@shared/ui';

import type { AdminUser } from '../api/adminUserApi';
import { ADMIN_USER_STATUS_LABELS, formatAdminDate } from '../model/adminUserDisplay';

export interface AdminUserListProps {
  users: readonly AdminUser[];
  // 넓은 화면에서 오른쪽 패널에 열린 사용자
  selectedUserId?: string;
  // 줄을 누르면 부른다(AD-02). 체크 모드에서는 쓰지 않는다.
  onSelect?: (userId: string) => void;
  // 넘기면 체크 모드(AD-10 수신자 고르기): 줄마다 체크 상자를 두고, 줄을 누르면 체크가 바뀐다.
  checked?: {
    ids: ReadonlySet<string>;
    // 더 고를 수 없을 때(최대 인원) 체크하지 않은 줄을 막는다.
    full: boolean;
    onChange(userId: string, checked: boolean): void;
  };
}

const userTitle = (user: AdminUser) => (user.nickname ? `${user.realName} (${user.nickname})` : user.realName);

// AD-02 사용자 목록. 이름·닉네임·이메일·가입일을 보여 주고, 정지·탈퇴 계정은 상태를 오른쪽에 표시한다.
// 사용자가 입력한 값은 글자로만 그린다(AGENTS.md XSS 규칙).
export function AdminUserList({ users, selectedUserId, onSelect, checked }: AdminUserListProps) {
  return (
    <GlassCard padding="none" className="divide-y divide-border-subtle px-4 py-1">
      {users.map((user) => {
        const row = {
          title: userTitle(user),
          subtitle: `${user.email} · ${formatAdminDate(user.createdAt)} 가입`,
          trailing: user.status === 'ACTIVE' ? null : (
            <span className="shrink-0 rounded-full bg-danger-soft px-2 py-0.5 text-caption font-semibold text-danger">
              {ADMIN_USER_STATUS_LABELS[user.status]}
            </span>
          ),
        };
        if (checked) {
          const isChecked = checked.ids.has(user.userId);
          const disabled = checked.full && !isChecked;
          return (
            <label key={user.userId} className={['block', disabled ? 'opacity-50' : 'cursor-pointer'].join(' ')}>
              <ListItem
                chevron={false}
                leading={
                  <span className="relative inline-flex">
                    <input
                      type="checkbox"
                      className="peer sr-only"
                      aria-label={row.title}
                      checked={isChecked}
                      disabled={disabled}
                      onChange={(event) => checked.onChange(user.userId, event.target.checked)}
                    />
                    <span
                      aria-hidden="true"
                      className={[
                        'inline-flex size-6 items-center justify-center rounded-md ring-1 ring-inset peer-focus-visible:shadow-[var(--focus-ring)]',
                        isChecked ? 'bg-primary-soft ring-primary' : 'bg-glass-input ring-glass-edge',
                      ].join(' ')}
                    >
                      <CheckMark checked={isChecked} className="size-4" />
                    </span>
                  </span>
                }
                {...row}
              />
            </label>
          );
        }
        return (
          <ListItem
            key={user.userId}
            className={user.userId === selectedUserId ? 'rounded-xl bg-primary-soft' : undefined}
            leading={<Avatar name={user.realName} src={profileAvatarSrc(user.profileImageUrl)} size={40} decorative />}
            {...row}
            onClick={onSelect ? () => onSelect(user.userId) : undefined}
          />
        );
      })}
    </GlassCard>
  );
}
