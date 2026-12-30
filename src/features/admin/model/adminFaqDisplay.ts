// 관리자 이룸봇 FAQ 화면(AD-09)의 분류 이름·묶기·입력 검사·안내 문구. 서버 값 → 화면 글자 변환은 여기서만 한다.
import { isAppError } from '@shared/api';

import {
  ADMIN_FAQ_ANSWER_MAX_LENGTH,
  ADMIN_FAQ_CATEGORIES,
  ADMIN_FAQ_ERROR_CODES,
  ADMIN_FAQ_QUESTION_MAX_LENGTH,
  ADMIN_FAQ_SOURCE_KEY_FORMAT,
  type AdminFaq,
  type AdminFaqAddResult,
  type AdminFaqCategory,
  type AdminFaqInput,
} from '../api/adminFaqApi';

// 서버 기본 FAQ(faq-seed.json)의 질문을 보고 붙인 이름
export const ADMIN_FAQ_CATEGORY_LABELS: Record<AdminFaqCategory, string> = {
  PAYMENT: '기숙사비',
  FACILITY: '시설 이용',
  ADMISSION: '입사·퇴사',
  RULE: '생활 규칙',
  ROOMMATE: '룸메이트',
};

export interface AdminFaqGroup {
  category: AdminFaqCategory;
  faqs: AdminFaq[];
}

// 분류 순서(서버 FaqCategory 순서)대로 묶는다. FAQ가 없는 분류는 뺀다. 묶음 안은 서버가 준 순서 그대로다.
export function groupFaqsByCategory(faqs: readonly AdminFaq[]): AdminFaqGroup[] {
  return ADMIN_FAQ_CATEGORIES.map((category) => ({ category, faqs: faqs.filter((faq) => faq.category === category) })).filter(
    (group) => group.faqs.length > 0,
  );
}

export type AdminFaqField = keyof AdminFaqInput;
export type AdminFaqErrors = Partial<Record<AdminFaqField, string>>;

// FAQ 한 건 입력 검사. 문제가 없으면 빈 객체. 서버도 같은 규칙으로 다시 검사한다.
export function faqInputErrors(input: AdminFaqInput): AdminFaqErrors {
  const errors: AdminFaqErrors = {};
  if (!ADMIN_FAQ_SOURCE_KEY_FORMAT.test(input.sourceKey.trim())) {
    errors.sourceKey = '키는 영문 소문자·숫자로 시작하고, 소문자·숫자·마침표·밑줄·하이픈만 100자까지 쓸 수 있어요';
  }
  if (!input.question.trim()) errors.question = '질문을 적어 주세요';
  else if (input.question.length > ADMIN_FAQ_QUESTION_MAX_LENGTH) {
    errors.question = `질문은 ${ADMIN_FAQ_QUESTION_MAX_LENGTH}자까지 적을 수 있어요`;
  }
  if (!input.answer.trim()) errors.answer = '답변을 적어 주세요';
  else if (input.answer.length > ADMIN_FAQ_ANSWER_MAX_LENGTH) {
    errors.answer = `답변은 ${ADMIN_FAQ_ANSWER_MAX_LENGTH.toLocaleString('ko-KR')}자까지 적을 수 있어요`;
  }
  return errors;
}

// 새 FAQ 칸의 키. 같은 요청을 다시 보내도 두 번 들어가지 않도록 칸을 만들 때 한 번 정한다(서버는 같은 키·같은 내용을 건너뜀).
// 'admin.20261230093005.1'처럼 만든 시각(한국 시간)과 칸 번호로 만든다.
export function newFaqSourceKey(now: Date, index: number): string {
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString();
  const stamp = kst.slice(0, 19).replace(/[-:T]/g, '');
  return `admin.${stamp}.${index}`;
}

export function trimFaqInput(input: AdminFaqInput): AdminFaqInput {
  return { ...input, sourceKey: input.sourceKey.trim(), question: input.question.trim(), answer: input.answer.trim() };
}

export function addResultMessage(result: AdminFaqAddResult): string {
  if (result.added === 0) return '이미 같은 FAQ가 있어 새로 추가하지 않았어요';
  if (result.skipped === 0) return `FAQ ${result.added}개를 추가했어요`;
  return `FAQ ${result.added}개를 추가했어요. 같은 FAQ ${result.skipped}개는 건너뛰었어요`;
}

// 추가 실패 안내. 서버 규칙: 이미 있는 키에 다른 내용 409 UPDATE_CONFLICT, 형식 오류 400.
export function addFailureMessage(error: unknown): string {
  if (isAppError(error) && error.code === ADMIN_FAQ_ERROR_CODES.sourceKeyConflict) {
    return '이미 있는 키에 다른 내용을 넣었어요. 키를 바꿔 주세요';
  }
  if (isAppError(error) && error.status === 400) return '입력 내용을 다시 확인해 주세요';
  return '추가하지 못했어요. 잠시 후 다시 시도해 주세요';
}

export function seedResultMessage(added: number): string {
  return added > 0 ? `기본 FAQ ${added}개를 넣었어요` : '이미 FAQ가 있어 기본 FAQ를 넣지 않았어요';
}

// 켜기·끄기 실패 안내. 없는 FAQ는 404.
export function activeFailureMessage(error: unknown): string {
  if (isAppError(error) && error.status === 404) return 'FAQ를 찾을 수 없어요';
  return '바꾸지 못했어요. 잠시 후 다시 시도해 주세요';
}
