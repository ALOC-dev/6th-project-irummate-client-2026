// 서버 동의 기록 응답(GET /api/privacy/consents/me)의 consents 목록에서 한 종류를 찾는다. 모양이 다르면 null.
export interface ConsentView {
  type: string;
  status?: unknown;
  documentVersion?: unknown;
  currentDocumentVersion?: unknown;
  // 학기별 항목이 속한 학기(바꿀 때 그대로 돌려보낸다)와 마지막 결정 번호(없으면 null)
  scopeRef?: unknown;
  decisionId?: unknown;
}

export function findConsentView(raw: unknown, type: string): ConsentView | null {
  if (!raw || typeof raw !== 'object') return null;
  const { consents } = raw as { consents?: unknown };
  if (!Array.isArray(consents)) return null;
  const view = consents.find(
    (item): item is ConsentView =>
      typeof item === 'object' && item !== null && (item as { type?: unknown }).type === type,
  );
  return view ?? null;
}

// 동의함은 AGREED이고 동의한 버전이 서버의 현재 버전과 같을 때뿐이다. 조회 전·실패·모르는 값은 모두 동의 안 함이다.
export function isCurrentAgreement(view: ConsentView | null): boolean {
  return (
    view?.status === 'AGREED' &&
    typeof view.documentVersion === 'string' &&
    view.documentVersion === view.currentDocumentVersion
  );
}
