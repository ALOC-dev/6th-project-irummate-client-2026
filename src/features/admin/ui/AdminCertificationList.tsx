import { GlassCard, ListItem } from '@shared/ui';

import type { AdminCertification } from '../api/adminCertificationApi';
import { formatAdminDate } from '../model/adminUserDisplay';

export interface AdminCertificationListProps {
  certifications: readonly AdminCertification[];
  // 넓은 화면에서 오른쪽 패널에 열린 요청
  selectedCertificationId?: string;
  onSelect(certificationId: string): void;
}

// AD-04 인증 요청 목록. 이름(닉네임)·학기·요청일을 보여 준다. 상태는 탭으로 나뉘어 있어 줄마다 적지 않는다.
// 사용자가 입력한 값은 글자로만 그린다(AGENTS.md XSS 규칙).
export function AdminCertificationList({ certifications, selectedCertificationId, onSelect }: AdminCertificationListProps) {
  return (
    <GlassCard padding="none" className="divide-y divide-border-subtle px-4 py-1">
      {certifications.map((item) => (
        <ListItem
          key={item.certificationId}
          className={item.certificationId === selectedCertificationId ? 'rounded-xl bg-primary-soft' : undefined}
          title={item.nickname ? `${item.realName} (${item.nickname})` : item.realName || '-'}
          subtitle={`${item.semester} 학기 · ${formatAdminDate(item.createdAt)} 요청`}
          onClick={() => onSelect(item.certificationId)}
        />
      ))}
    </GlassCard>
  );
}
