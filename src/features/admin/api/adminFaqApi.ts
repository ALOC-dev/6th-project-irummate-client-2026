// 관리자 이룸봇 FAQ API. 경로는 서버 AdminFaqController(/api/admin/chatbot/faqs), 함수 이름은 그 메서드(list·add·seed·changeActive)에 대상을 붙인다.
// 서버에 FAQ 수정·삭제 API는 없다. 틀린 FAQ는 끄고 새 키로 추가한다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';
import type { components } from '@shared/api/generated/schema';

import { pickKnown, readCount, readFlag, readText } from './adminApiValues';

type AddFaqsRequest = components['schemas']['AddRequest'];
type AddFaqsResponse = components['schemas']['AddResponse'];
type SeedFaqsResponse = components['schemas']['SeedResponse'];
type ActiveRequest = components['schemas']['ActiveRequest'];

// 생성 타입의 FAQ 목록(ListResponse.faqs)은 서버의 같은 이름 다른 타입(공지 수집 Item)을 가리킨다(OpenAPI 이름 겹침).
// 그래서 목록 한 건의 모양은 서버 AdminFaqDtos.Item을 보고 여기에 직접 적는다.
interface FaqItemResponse {
  id?: number;
  sourceKey?: string;
  category?: string;
  question?: string;
  answer?: string;
  active?: boolean;
}

export const ADMIN_FAQ_CATEGORIES = ['PAYMENT', 'FACILITY', 'ADMISSION', 'RULE', 'ROOMMATE'] as const;
// 서버 FaqCategory
export type AdminFaqCategory = (typeof ADMIN_FAQ_CATEGORIES)[number];

// 서버 AdminFaqDtos 제한
export const ADMIN_FAQ_SOURCE_KEY_FORMAT = /^[a-z0-9][a-z0-9._-]{0,99}$/;
export const ADMIN_FAQ_QUESTION_MAX_LENGTH = 500;
export const ADMIN_FAQ_ANSWER_MAX_LENGTH = 8000;
// 한 번에 추가할 수 있는 개수
export const ADMIN_FAQ_ADD_MAX_COUNT = 50;

export const ADMIN_FAQ_ERROR_CODES = {
  // 이미 있는 키에 다른 내용을 보냄(같은 내용이면 건너뛰고 skipped로 센다)
  sourceKeyConflict: 'UPDATE_CONFLICT',
} as const;

export interface AdminFaq {
  id: number;
  sourceKey: string;
  category: AdminFaqCategory;
  question: string;
  answer: string;
  active: boolean;
}

export interface AdminFaqInput {
  // 영문 소문자·숫자로 시작하고 소문자·숫자·`._-`만, 100자까지. 같은 FAQ를 두 번 넣지 않게 하는 키다.
  sourceKey: string;
  category: AdminFaqCategory;
  question: string;
  answer: string;
}

export interface AdminFaqAddResult {
  added: number;
  // 같은 키·같은 내용이라 건너뛴 개수
  skipped: number;
}

function toFaq(data: FaqItemResponse): AdminFaq | null {
  if (typeof data.id !== 'number' || !Number.isInteger(data.id)) return null;
  const category = pickKnown<AdminFaqCategory | 'UNKNOWN'>(data.category, ADMIN_FAQ_CATEGORIES, 'UNKNOWN');
  if (category === 'UNKNOWN') return null;
  return {
    id: data.id,
    sourceKey: readText(data.sourceKey),
    category,
    question: readText(data.question),
    answer: readText(data.answer),
    active: readFlag(data.active),
  };
}

// GET /api/admin/chatbot/faqs (operationId: list). 꺼진 FAQ도 함께 온다. 페이지 나눔 없음.
export async function listFaqs(): Promise<AdminFaq[]> {
  const response = await apiClient.get<ApiEnvelope<{ faqs?: FaqItemResponse[] } | null>>('/api/admin/chatbot/faqs');
  return (unwrap(response.data)?.faqs ?? []).map(toFaq).filter((item): item is AdminFaq => item !== null);
}

// POST /api/admin/chatbot/faqs (operationId: add). 1~50개. 이미 있는 키에 다른 내용이면 409 UPDATE_CONFLICT.
export async function addFaqs(faqs: AdminFaqInput[]): Promise<AdminFaqAddResult> {
  if (faqs.length < 1 || faqs.length > ADMIN_FAQ_ADD_MAX_COUNT) throw new Error('FAQ는 한 번에 1~50개를 추가합니다.');
  const body: AddFaqsRequest = { faqs };
  const response = await apiClient.post<ApiEnvelope<AddFaqsResponse | null>>('/api/admin/chatbot/faqs', body);
  const data = unwrap(response.data);
  return { added: readCount(data?.added), skipped: readCount(data?.skipped) };
}

// POST /api/admin/chatbot/faqs/seed (operationId: seed). 서버에 들어 있는 기본 FAQ를 넣는다.
// FAQ가 하나라도 있으면 넣지 않고 0을 준다.
export async function seedFaqs(): Promise<number> {
  const response = await apiClient.post<ApiEnvelope<SeedFaqsResponse | null>>('/api/admin/chatbot/faqs/seed');
  return readCount(unwrap(response.data)?.added);
}

// PATCH /api/admin/chatbot/faqs/{id}/active (operationId: changeActive). 204. 없는 FAQ는 404 NOT_FOUND_FAQ.
export async function changeFaqActive(id: number, active: boolean): Promise<void> {
  const body: ActiveRequest = { active };
  await apiClient.patch(`/api/admin/chatbot/faqs/${id}/active`, body);
}
