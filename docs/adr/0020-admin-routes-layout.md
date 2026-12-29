# 0020. 관리자 화면 경로와 배치: 상세는 목록 옆 패널, 앱은 관리자 홈 허브

- 날짜: 2026-12-29
- 단계: 6단계 (관리자)
- 상태: 결정됨 (`paths.ts` 계약 변경은 uukdo 리뷰 대기)
- 결정한 사람: iaruok
- 관련: 0001(결정 6, 관리자 페이지는 AdminGate 통과 뒤 `React.lazy`로 불러옴)

## 배경

관리자 화면은 10개(AD-01~10)이고, 같은 화면을 앱(좁은 화면)과 관리자 웹(넓은 화면)에서 함께 쓴다. v1.6 디자인에 관리자 화면이 없어서 경로, 목록·상세 배치, 메뉴 방식, 뒤로가기를 정해야 했다.

- 지금까지 `paths.ts`에는 `paths.admin.home`(`/admin`)만 있었다.
- 사용자·기숙사 인증·신고는 "목록 → 상세"를 오가며 여러 건을 연달아 처리한다.
- 앱의 Android 뒤로가기는 기록이 없을 때 `/admin` 아래 모든 화면에서 앱 종료 확인을 띄웠다.

## 결정

1. **경로 이름은 서버 관리자 API 경로에 맞춘다.** `paths.admin`에 필드만 더하고 기존 `home`은 그대로 둔다.

   | 화면 | 경로 | `paths` |
   | --- | --- | --- |
   | AD-01 관리자 홈 | `/admin` | `admin.home` |
   | AD-02 사용자 목록 | `/admin/users` | `admin.users` |
   | AD-03 사용자 상세 | `/admin/users/:userId` | `admin.user(userId)` |
   | AD-04 기숙사 인증 목록·상세 | `/admin/certifications`, `/admin/certifications/:certificationId` | `admin.certifications`, `admin.certification(id)` |
   | AD-05 지표 | `/admin/monitoring` | `admin.monitoring` |
   | AD-06 신고 목록·상세 | `/admin/reports`, `/admin/reports/:reportId` | `admin.reports`, `admin.report(id)` |
   | AD-07 매칭 일정 | `/admin/matching-config` | `admin.matchingConfig` |
   | AD-08 생활관 일정 | `/admin/dormitory-schedules` | `admin.dormitorySchedules` |
   | AD-09 FAQ | `/admin/faqs` | `admin.faqs` |
   | AD-10 공지 알림 발송 | `/admin/announcement` | `admin.announcement` |

   - 상세 경로 3개는 `routePatterns`(`adminUser`·`adminCertification`·`adminReport`)에도 둔다.
   - 공지 발송은 서버 API가 `/api/admin/notifications`이지만, 사용자 알림 목록(`/notifications`)과 헷갈리지 않게 `announcement`로 둔다.
   - 쪽 번호·상태 탭은 쿼리(`?page=`, `?status=`)로, 정지·반려 시트는 기존 규칙대로 쿼리로 연다.

2. **사용자·인증·신고 상세는 목록 아래 중첩 화면(목록 옆 패널)으로 둔다.**
   - 넓은 화면(관리자 웹)은 왼쪽 목록과 오른쪽 상세를 나란히 보여 준다. 처리한 뒤 목록에서 다음 건을 바로 누를 수 있다.
   - 좁은 화면(앱)은 칸 두 개가 들어가지 않으므로 상세가 전체 화면을 쓴다.
   - 주소는 같으므로 앱·웹 모두 뒤로가기로 목록에 돌아온다.
   - 대안이던 "별도 화면"(목록과 상세를 오가며 처리)과 "옆에서 나오는 시트"(시트 위에 반려 시트가 또 겹침)는 쓰지 않는다.

3. **메뉴: 넓은 화면은 왼쪽 메뉴, 좁은 화면(앱)은 관리자 홈 허브.**
   - 앱에는 메뉴 막대가 없다. 관리자 홈의 메뉴 묶음에서 각 화면으로 들어가고, 뒤로가기로 돌아온다. 하단 탭은 쓰지 않는다.
   - 메뉴는 세 묶음이다: 회원(사용자·기숙사 인증·신고), 운영 설정(매칭 일정·생활관 일정·FAQ·공지 발송), 지표.
   - 왼쪽 메뉴와 관리자 홈 허브는 같은 목록(`pages/admin/adminMenu.ts`)을 쓴다.
   - 넓은 화면 기준은 Tailwind 기본 `lg`(1024px)다. 디자인 토큰에 화면 너비 기준값이 생기면 그 값으로 바꾼다.

4. **화면 틀(`AdminLayout`)과 화면 12개를 모두 AdminGate 통과 뒤 `React.lazy`로 불러온다.** 메뉴 이름도 관리자 묶음에만 들어가, 일반 사용자 앱 묶음에는 관리자 코드가 없다(0001 결정 6).

5. **앱 기록이 없을 때 Android 뒤로가기: 관리자 하위 화면은 관리자 홈으로, 관리자 홈에서만 앱 종료 확인.** 알림 등으로 하위 화면이 바로 열렸을 때 앱이 바로 끝나지 않게 한다. 사용자 화면의 "하위 화면 → 홈" 규칙과 같은 방식이다.

## 결과

- 화면 10개는 우선 빈 자리 화면이다. 각 화면의 내용과 두 칸 배치 부품은 화면별 PR에서 만든다.
- 앱의 좁은 화면 하위 화면에는 아직 뒤로가기 막대가 없다. iOS에는 뒤로가기 버튼이 없으므로, 화면별 PR에서 머리 막대(`PageHeader`)의 뒤로가기를 함께 넣는다.
- `paths.ts`는 계약 파일이라 uukdo의 리뷰를 받은 뒤 병합한다.
