// 관리자 신고 화면(AD-06)의 상태 탭·표시 문구·메모 검사·실패 안내. 서버 값 → 화면 글자 변환은 여기서만 한다.
import { isAppError } from '@shared/api';

import { ADMIN_RECRUITMENT_ERROR_CODES } from '../api/adminRecruitmentApi';
import {
  ADMIN_REPORT_NOTE_MAX_LENGTH,
  ADMIN_REPORT_STATUSES,
  type AdminReport,
  type AdminReportReviewStatus,
  type AdminReportStatus,
} from '../api/adminReportApi';

export const ADMIN_REPORT_STATUS_LABELS: Record<AdminReportStatus, string> = {
  PENDING: '처리 대기',
  REVIEWED: '검토 완료',
  ACTION_TAKEN: '조치 완료',
  DISMISSED: '기각',
};

// 목록 상태 탭. 첫 탭(처리 대기)이 기본이다.
export const ADMIN_REPORT_TABS = ADMIN_REPORT_STATUSES;

// 처리 시트에서 고를 수 있는 결과(서버는 처리 대기로 되돌리지 못하게 한다)
export const ADMIN_REPORT_REVIEW_OPTIONS: ReadonlyArray<{ value: AdminReportReviewStatus; description: string }> = [
  { value: 'REVIEWED', description: '확인했지만 따로 조치하지 않음' },
  { value: 'ACTION_TAKEN', description: '정지·글 숨김 등 조치함' },
  { value: 'DISMISSED', description: '신고 내용이 맞지 않음' },
];

// 신고한 곳(features/report가 보내는 값). 모르는 값은 서버 글자를 그대로 보여 준다.
const SOURCE_LABELS: Record<string, string> = {
  RECRUITMENT: '매이트 모집글',
  MATCHING_PROFILE: '매칭 프로필',
  CHAT_MESSAGE: '채팅 메시지',
};

export function reportSourceLabel(sourceType: string): string {
  return SOURCE_LABELS[sourceType] ?? (sourceType || '-');
}

// 주소의 ?status= 값 → 탭. 없거나 모르는 값이면 처리 대기.
export function reportTabFrom(value: string | null): AdminReportStatus {
  return ADMIN_REPORT_TABS.find((tab) => tab === value) ?? 'PENDING';
}

// 신고자·대상 이름. 닉네임이 없으면(미설정·탈퇴) 그렇게 적고, 탈퇴했으면 표시한다.
export function reportPersonLabel(nickname: string | null, withdrawn: boolean): string {
  const name = nickname ?? '닉네임 없음';
  return withdrawn ? `${name} (탈퇴)` : name;
}

// 모집글 신고면서 글 ID가 있을 때만 숨길 수 있다.
export function hideableRecruitmentId(report: AdminReport): string | null {
  return report.sourceType === 'RECRUITMENT' && report.sourceId ? report.sourceId : null;
}

// 관리자 메모 검사. 선택 항목이라 길이만 본다. 문제가 없으면 null.
export function reportNoteError(note: string): string | null {
  return note.length > ADMIN_REPORT_NOTE_MAX_LENGTH ? `메모는 ${ADMIN_REPORT_NOTE_MAX_LENGTH}자까지 적을 수 있어요` : null;
}

// 처리 저장 실패 안내. 서버 규칙: 없는 신고 404, 잘못된 상태·메모 400.
export function reviewFailureMessage(error: unknown): string {
  const status = isAppError(error) ? error.status : undefined;
  if (status === 404) return '신고를 찾을 수 없어요';
  if (status === 400) return '처리 결과나 메모를 다시 확인해 주세요';
  return '저장하지 못했어요. 잠시 후 다시 시도해 주세요';
}

// 모집글 숨김 실패 안내. 없는 글은 404 RECRUITMENT_NOT_FOUND(작성자가 지웠을 수 있음).
export function hideFailureMessage(error: unknown): string {
  if (isAppError(error) && error.code === ADMIN_RECRUITMENT_ERROR_CODES.recruitmentNotFound) {
    return '모집글을 찾을 수 없어요. 이미 지워진 글일 수 있어요';
  }
  return '모집글을 숨기지 못했어요. 잠시 후 다시 시도해 주세요';
}
