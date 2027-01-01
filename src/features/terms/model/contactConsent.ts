// 최종 확정 건별 연락처 제공 동의(서버 ConsentsResponse.ContactContext).
export interface ContactContext {
  pairRef: string;
  // 확정 건의 공개 세대. 실명·전화번호가 바뀌거나 인증 동의를 철회하면 올라가고, 이전 동의는 끝난다.
  revision: number;
  semester: string;
  // 지금 연락처를 교환할 수 없으면(인증 만료·차단·기간 종료) 서버가 상대·내 정보를 비운다.
  partnerId: string | null;
  partnerNickname: string;
  myName: string;
  myPhone: string;
  agreed: boolean;
  decisionId: number | null;
  // 둘 다 동의해 상대 연락처를 조회할 수 있음
  available: boolean;
  canAgree: boolean;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function toContext(raw: unknown): ContactContext | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.pairRef !== 'string' || typeof item.revision !== 'number') return null;
  return {
    pairRef: item.pairRef,
    revision: item.revision,
    semester: text(item.semester),
    partnerId: text(item.partnerId) || null,
    partnerNickname: text(item.partnerNickname),
    myName: text(item.myName),
    myPhone: text(item.myPhone),
    agreed: item.status === 'AGREED',
    decisionId: typeof item.decisionId === 'number' ? item.decisionId : null,
    available: item.available === true,
    canAgree: item.canAgree === true,
  };
}

export function readContactContexts(raw: unknown): ContactContext[] {
  if (!raw || typeof raw !== 'object') return [];
  const { contactContexts } = raw as { contactContexts?: unknown };
  return Array.isArray(contactContexts) ? contactContexts.flatMap((item) => toContext(item) ?? []) : [];
}

// 그 상대와의 확정 건. 상대를 비운 확정 건은 어느 상대인지 알 수 없어 고르지 않는다.
export function findContactContext(contexts: readonly ContactContext[], partnerId: string): ContactContext | null {
  return contexts.find((context) => context.partnerId === partnerId) ?? null;
}

// '2026-2' → '2026년 2학기'
export function semesterLabel(semester: string): string {
  const match = /^(\d{4})-([12])$/.exec(semester);
  return match ? `${match[1]}년 ${match[2]}학기` : semester;
}
