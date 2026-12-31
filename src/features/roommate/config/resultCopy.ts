// 매칭 결과(MC-03) 문구. v1.6 문구 그대로다("채팅 시작" 버튼만 v1.6 결과 화면에 없어 더함).
export const RESULT_COPY = {
  matchedLine: (name: string) => `${name}님과 매칭되었어요!`,
  sentLine1: (name: string) => `${name}님에게`,
  sentLine2: '좋아요를 보냈어요',
  matchedSub: '이제 채팅으로 인사를 나눠보세요',
  sentSub: '상대도 좋아요를 누르면 매칭돼요',
  importantMatch: '중요 항목 일치',
  compatibility: '생활 궁합',
  info: ['서로에게 좋아요를 보내면 매칭되고, 채팅방이 열려요.', '채팅을 통해 이야기를 나누고 최종 확정할 수 있어요.'],
  startChat: '채팅 시작',
  back: '돌아가기',
  avatarsLabel: (name: string) => `나와 ${name}님`,
} as const;
