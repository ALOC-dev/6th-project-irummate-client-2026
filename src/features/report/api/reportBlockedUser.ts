import { toReportRequest, type ReportTarget } from '../model/report';
import { reportUser } from './reportApi';

/** 차단만 했을 때 운영팀이 알 수 있게 함께 남기는 신고 사유 */
export const BLOCK_REPORT_REASON = '사용자가 차단함(차단할 때 자동 접수)';

// 차단 확인 시트에서 차단하면 신고도 한 건 남긴다. 차단 관계는 관리자 화면에 보이지 않아서다(App Store 심사 지침 1.2).
// 차단은 이미 끝났으므로 신고가 실패해도(10분 안 중복 409, 1시간 10회 초과 429 등) 사용자에게 알리지 않는다.
export async function reportBlockedUser(target: ReportTarget): Promise<void> {
  try {
    await reportUser(target.userId, toReportRequest(target, BLOCK_REPORT_REASON));
  } catch {
    // 신고 기록만 빠진다. 차단은 그대로 유지된다.
  }
}
