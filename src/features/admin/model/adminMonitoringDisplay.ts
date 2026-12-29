// 관리자 지표 화면(AD-05)의 수치 이름과 표시. 수치 뜻은 서버 AdminMonitoringService 계산을 따른다.
import type { MonitoringSummary } from '../api/adminMonitoringApi';

export interface MonitoringMetric {
  label: string;
  value: number;
}

// 매칭 5개 수치(누적). 하트 매칭은 서로 하트를 보낸 쌍이다.
export function matchingMetrics(summary: MonitoringSummary): MonitoringMetric[] {
  const { matching } = summary;
  return [
    { label: '보낸 하트', value: matching.heartSent },
    { label: '하트 매칭', value: matching.heartMatched },
    { label: '확정 대기', value: matching.confirmPending },
    { label: '최종 확정', value: matching.finalConfirmed },
    { label: '종료된 매칭', value: matching.closed },
  ];
}

// 채팅 5개 수치. 서버가 이용 중인 사용자의 매칭 채팅방만 센다. 오늘은 한국 시간 0시부터다.
export function chatMetrics(summary: MonitoringSummary): MonitoringMetric[] {
  const { chat } = summary;
  return [
    { label: '전체 채팅방', value: chat.totalRooms },
    { label: '열린 채팅방', value: chat.openRooms },
    { label: '닫힌 채팅방', value: chat.closedRooms },
    { label: '전체 메시지', value: chat.totalMessages },
    { label: '오늘 메시지', value: chat.messagesToday },
  ];
}

// 1234 → '1,234'. 값이 작아 줄여 쓰지 않는다.
export function formatCount(value: number): string {
  return value.toLocaleString('ko-KR');
}

// 서버 시각('2026-12-29T09:05:30', 한국 시간) → '2026.12.29 09:05'. 읽을 수 없으면 '-'.
export function formatAdminDateTime(value: string | null): string {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value) : null;
  return match ? `${match[1]}.${match[2]}.${match[3]} ${match[4]}:${match[5]}` : '-';
}
