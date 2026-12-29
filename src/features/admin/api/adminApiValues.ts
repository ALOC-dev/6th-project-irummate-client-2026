// 관리자 API 응답을 읽을 때 쓰는 작은 도구. 생성 타입(OpenAPI)은 모든 필드가 선택이라 값 확인을 여기서 한다.

export function readText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function readOptionalText(value: unknown): string | null {
  return typeof value === 'string' && value ? value : null;
}

export function readCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

// 서버 페이지 응답(목록 + page·size·totalElements·totalPages·hasNext)에서 페이지 정보만 꺼낸다.
export interface AdminPageInfo {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
}

export function readPageInfo(data: {
  page?: number;
  size?: number;
  totalElements?: number;
  totalPages?: number;
  hasNext?: boolean;
}): AdminPageInfo {
  return {
    page: readCount(data.page),
    size: readCount(data.size),
    totalElements: readCount(data.totalElements),
    totalPages: readCount(data.totalPages),
    hasNext: data.hasNext === true,
  };
}

export function pickKnown<T extends string>(value: unknown, known: readonly T[], fallback: T): T {
  return known.find((item) => item === value) ?? fallback;
}
