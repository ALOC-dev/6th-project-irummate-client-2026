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
3. 홈은 맨 위에서 아래로 당기면 공지·일정·안 읽은 알림 수를 다시 불러온다.
4. 입력칸 글자는 `text-input`(16px)을 쓰고, viewport에 `maximum-scale=1`을 둔다. 터치 기기에서는 스크롤 막대를 숨긴다.

## 쓰지 않은 방법

- View Transitions: iOS 18부터만 되고(지원 대상은 iOS 15부터), 뒤로 가기에서는 라우터가 검색값만 바뀌어도 움직일 수 있다.
- iOS 웹뷰의 기본 손짓(`allowsBackForwardNavigationGestures`): 앞으로 가기 손짓과 가입 화면까지 함께 켜지고, 화면 전환 움직임과 겹친다.

## 결과

- `maximum-scale=1`이라 앱에서 두 손가락으로 화면을 확대할 수 없다.
- 밀어서 뒤로 갈 때 이전 화면이 뒤에 비쳐 보이지는 않는다. 배경이 보이다가 이전 화면이 들어온다.
- iOS 실기기에서 손짓과 부드러움을 확인해야 한다.
