import { NavLink, Outlet } from 'react-router';

import { ADMIN_MENU } from '@pages/admin/adminMenu';

import { paths } from '../router/paths';

const LINK_BASE = 'block rounded-xl px-3 py-2 text-body-sm font-semibold';

// 관리자 화면 틀. routes.tsx가 AdminGate 통과 뒤에만 React.lazy로 불러온다(docs/adr/0001 결정 6).
// 넓은 화면(lg 이상, 관리자 웹)은 왼쪽 메뉴를 둔다.
// 좁은 화면(앱)은 메뉴 막대 없이 관리자 홈 허브에서 각 화면으로 들어가고, 뒤로가기로 돌아온다. 하단 탭은 쓰지 않는다.
export default function AdminLayout() {
  return (
    <div className="min-h-dvh bg-surface-page lg:flex">
      <aside className="hidden shrink-0 border-r border-border-subtle bg-glass-bar lg:block lg:w-60">
        <nav aria-label="관리자 메뉴 막대" className="sticky top-0 flex flex-col gap-5 px-3 pt-[calc(var(--safe-area-top)+1rem)] pb-6">
          <NavLink
            to={paths.admin.home}
            end
            className={({ isActive }) => [LINK_BASE, isActive ? 'bg-primary-soft text-primary' : 'text-fg-body'].join(' ')}
          >
            관리자 홈
          </NavLink>
          {ADMIN_MENU.map((group) => (
            <section key={group.title} aria-label={group.title}>
              <h2 className="mb-1 px-3 text-caption font-semibold text-fg-muted">{group.title}</h2>
              <ul className="flex flex-col gap-0.5">
                {group.items.map((item) => (
                  <li key={item.to}>
                    {/* 상세 화면(/admin/users/12 등)에서도 목록 메뉴가 선택된 것으로 보인다. */}
                    <NavLink
                      to={item.to}
                      className={({ isActive }) => [LINK_BASE, isActive ? 'bg-primary-soft text-primary' : 'text-fg-body'].join(' ')}
                    >
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  );
}
