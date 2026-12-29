import { useNavigate } from 'react-router';

import { GlassCard, ListItem } from '@shared/ui';

import { ScreenPlaceholder } from '../ScreenPlaceholder';
import { ADMIN_MENU } from './adminMenu';

// AD-01. 관리자 홈 허브: 메뉴 묶음에서 각 화면으로 들어간다. 처리할 일 요약 카드는 지표 화면 작업 때 더한다.
export default function AdminHomePage() {
  const navigate = useNavigate();

  return (
    <>
      <ScreenPlaceholder screenId="AD-01" name="관리자 홈" />
      <nav aria-label="관리자 메뉴" className="flex flex-col gap-4 px-4 pb-6">
        {ADMIN_MENU.map((group) => (
          <section key={group.title} aria-label={group.title}>
            <h2 className="mb-2 px-1 text-caption font-semibold text-fg-muted">{group.title}</h2>
            <GlassCard padding="none" className="divide-y divide-border-subtle px-4 py-1">
              {group.items.map((item) => (
                <ListItem key={item.to} title={item.label} onClick={() => void navigate(item.to)} />
              ))}
            </GlassCard>
          </section>
        ))}
      </nav>
    </>
  );
}
