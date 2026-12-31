import { profileAvatarSrc } from '@shared/lib';
import { Avatar, GlassCard } from '@shared/ui';

import type { AdminUserDetail } from '../api/adminUserApi';
import {
  ADMIN_USER_STATUS_LABELS,
  certificationStatusLabel,
  formatAdminDate,
  genderLabel,
} from '../model/adminUserDisplay';

export interface AdminUserDetailCardProps {
  user: AdminUserDetail;
}

// AD-03 사용자 상세 정보. 전화번호·학번은 가리지 않고 그대로 보여 준다(관리자 확인용으로 정함).
// 화면에만 그리고 로그·오류 기록에는 남기지 않는다.
export function AdminUserDetailCard({ user }: AdminUserDetailCardProps) {
  const rows: Array<[string, string]> = [
    ['닉네임', user.nickname ?? '정하지 않음'],
    ['이메일', user.email || '-'],
    ['전화번호', user.phoneNumber || '-'],
    ['학번', user.studentId || '-'],
    ['학과', user.department || '-'],
    ['나이', user.age === null ? '-' : `${user.age}세`],
    ['성별', genderLabel(user.gender)],
    ['가입일', formatAdminDate(user.createdAt)],
    ['기숙사 인증', certificationStatusLabel(user.certificationStatus)],
    ['생활 패턴 설문', user.surveyCompleted ? '완료' : '안 함'],
  ];

  return (
    <GlassCard className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Avatar name={user.realName} src={profileAvatarSrc(user.profileImageUrl)} size={56} decorative />
        <div className="min-w-0">
          <p className="m-0 truncate text-title-3 font-bold text-fg-strong">{user.realName || '-'}</p>
          <p className="m-0 text-body-sm text-fg-muted">
            {ADMIN_USER_STATUS_LABELS[user.status]}
            {user.role === 'ADMIN' ? ' · 관리자' : ''}
          </p>
        </div>
      </div>
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-body-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-fg-muted">{label}</dt>
            <dd className="m-0 min-w-0 break-all text-fg-strong">{value}</dd>
          </div>
        ))}
      </dl>
    </GlassCard>
  );
}
