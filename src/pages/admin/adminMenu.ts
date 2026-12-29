import { paths } from '@app/router/paths';

// 관리자 메뉴. 넓은 화면의 왼쪽 메뉴(AdminLayout)와 관리자 홈 허브(AD-01)가 같은 목록을 쓴다.
// 좁은 화면(앱)에는 메뉴 막대가 없고, 관리자 홈에서 각 화면으로 들어간다.
export interface AdminMenuItem {
  label: string;
  to: string;
}

export interface AdminMenuGroup {
  title: string;
  items: readonly AdminMenuItem[];
}

export const ADMIN_MENU: readonly AdminMenuGroup[] = [
  {
    title: '회원',
    items: [
      { label: '사용자', to: paths.admin.users },
      { label: '기숙사 인증', to: paths.admin.certifications },
      { label: '신고', to: paths.admin.reports },
    ],
  },
  {
    title: '운영 설정',
    items: [
      { label: '매칭 일정', to: paths.admin.matchingConfig },
      { label: '생활관 일정', to: paths.admin.dormitorySchedules },
      { label: 'FAQ', to: paths.admin.faqs },
      { label: '공지 발송', to: paths.admin.announcement },
    ],
  },
  {
    title: '지표',
    items: [{ label: '지표', to: paths.admin.monitoring }],
  },
];
