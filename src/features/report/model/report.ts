import type { components } from '@shared/api/generated/schema';

/** 신고한 곳. 서버 sourceType에 그대로 보낸다(관리자 화면이 이 값으로 거른다). */
export type ReportSourceType = 'RECRUITMENT' | 'MATCHING_PROFILE' | 'CHAT_MESSAGE';

export interface ReportTarget {
  /** 신고할 사람(글 작성자·프로필 주인·메시지 보낸 사람)의 사용자 번호 */
  userId: string;
  sourceType: ReportSourceType;
  /** 모집 글·프로필·메시지의 고유 번호 */
  sourceId: string;
  /** 무엇을 신고하는지 확인창에 보여 줄 글 */
  preview: string;
}

export type ReportRequest = components['schemas']['ReportRequestDto'];

/** 서버 ReportRequestDto의 reason 제한과 같다. */
export const REPORT_REASON_MAX_LENGTH = 2000;

export const REPORT_TITLES: Record<ReportSourceType, string> = {
  RECRUITMENT: '이 매이트 모집글을 신고하겠습니까?',
  MATCHING_PROFILE: '이 프로필을 신고하겠습니까?',
  CHAT_MESSAGE: '이 메시지를 신고하겠습니까?',
};

export function toReportRequest(target: ReportTarget, reason: string): ReportRequest {
  return { sourceType: target.sourceType, sourceId: target.sourceId, reason: reason.trim() };
}
