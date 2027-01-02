# 0032. 화면 전환은 짧고 가볍게, 뒤로가기·새로고침은 손짓으로도 한다

- 날짜: 2027-01-02
- 단계: 출시 준비
- 상태: 제안됨 (iaruok 리뷰)
- 결정한 사람: uukdo
- 관련: `app/layouts/PageTransition.tsx`, `app/layouts/EdgeSwipeBack.tsx`, `features/dorm/ui/PullToRefresh.tsx`, `index.html`

## 배경

화면 전환이 740ms라 길고, 움직이는 내내 유리 요소의 흐림(backdrop-filter)을 다시 계산했다. iOS 앱에는 밀어서 뒤로 가는 손짓이 없었고, 입력칸 글자가 15px이라 누르면 화면이 확대됐다.

## 결정

1. 화면 전환은 420ms로 줄이고 transform·opacity만 바꾼다. 움직이는 동안 흐림만 끄고 색 보정은 남긴다(`.page-moving`).
2. iOS 앱의 하단 탭 없는 화면(StackLayout)은 왼쪽 끝 20px에서 오른쪽으로 밀면 뒤로 간다. 갈 곳은 Android 뒤로가기 버튼과 같은 `backActionFor`가 정한다. 가입 화면과 관리자 화면에는 두지 않는다.
   - 미는 동안 이전 화면이 뒤에서 함께 따라온다. 화면을 떠날 때 React가 떼어 낸 DOM을 버리지 않고 들고 있다가(`previousPage.ts`, 최근 3개) 미는 동안만 붙인다. 복사하거나 다시 그리지 않고, 평소에는 문서에 없어 레이어가 늘지 않는다.
   - 다 밀면 그 화면을 덮어 둔 채 기록을 뒤로 옮기고, 실제 화면이 그려지면 스크롤 자리를 맞춘 뒤 치운다. 들어오는 움직임은 다시 재생하지 않는다.
   - 로그인·가입·관리자 화면으로 나가면 보관한 화면을 모두 버린다.
   - 120Hz 화면에서 60Hz로 묶이지 않도록 `Info.plist`에 `CADisableMinimumFrameDurationOnPhone`을 켠다.
3. 홈은 맨 위에서 아래로 당기면 공지·일정·안 읽은 알림 수를 다시 불러온다.
4. 입력칸 글자는 `text-input`(16px)을 쓰고, viewport에 `maximum-scale=1`을 둔다. 터치 기기에서는 스크롤 막대를 숨긴다.

## 쓰지 않은 방법

- View Transitions: iOS 18부터만 되고(지원 대상은 iOS 15부터), 뒤로 가기에서는 라우터가 검색값만 바뀌어도 움직일 수 있다.
- iOS 웹뷰의 기본 손짓(`allowsBackForwardNavigationGestures`): 앞으로 가기 손짓과 가입 화면까지 함께 켜지고, 화면 전환 움직임과 겹친다.

## 결과

- `maximum-scale=1`이라 앱에서 두 손가락으로 화면을 확대할 수 없다.
- 뒤에 비치는 화면은 떠날 때의 모습이다. 그 사이 바뀐 내용(읽음 표시 등)은 다 넘어간 뒤 바뀐다.
- 보관한 화면이 없으면(알림으로 바로 연 화면, 4개 넘게 거슬러 간 경우) 전처럼 배경이 보인다.
- iOS 실기기에서 손짓과 부드러움을 확인해야 한다.
