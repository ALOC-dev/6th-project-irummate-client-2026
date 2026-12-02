// 매칭 화면 설정값. 값을 바꿀 때는 이 파일만 고친다.

// 룸메이트 신청(매칭) 종료일, 한국 날짜 'YYYY-MM-DD'. 사용자용 매칭 기간 API가 없어 프론트에 둔다.
// null이면 D-day 배지를 숨긴다.
export const MATCH_END_DATE: string | null = null;

// 서버 카드의 name은 상대 닉네임이다. 닉네임 기능을 만들기 전까지 이 문구로 대신 보인다.
export const MATE_NAME_PLACEHOLDER = '닉네임';

// 궁합 점수 라벨 기준: 이 점수 이상이면 "찰떡궁합", 아니면 "잘 맞아요".
export const PERFECT_MATCH_SCORE = 90;
