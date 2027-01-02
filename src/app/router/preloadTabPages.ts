// 하단 탭 화면 파일을 미리 받는다. routes.tsx의 lazy와 같은 모듈이라 한 번만 받는다.
// 실패하면(연결 끊김) 넘어간다. 탭을 누를 때 라우터가 다시 받는다.
export function preloadTabPages(): void {
  void Promise.allSettled([
    import('@pages/home/HomePage'),
    import('@pages/match/MatchPage'),
    import('@pages/mate/MatePage'),
    import('@pages/my/MyPage'),
    // 머리글 봉투가 열리는 동안 기다리지 않게 채팅 목록도 받아 둔다.
    import('@pages/chat/ChatListPage'),
  ]);
}
