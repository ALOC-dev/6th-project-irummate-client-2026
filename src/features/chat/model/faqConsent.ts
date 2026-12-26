// 이룸봇 질문을 OpenAI로 보내는 동의(서버 FAQ_OPENAI_TRANSFER). 서버 문서: docs/faq-chatbot-app-integration.md
// 동의 기록 응답(GET /api/privacy/consents/me)의 consents에서 이 항목만 본다.
export const FAQ_CONSENT_TYPE = 'FAQ_OPENAI_TRANSFER';

// 사용자가 실제로 본 안내문의 버전. 안내 문구를 바꾸면 서버와 맞춰 함께 올린다(다르면 서버가 409로 거절한다).
export const FAQ_CONSENT_DOCUMENT_VERSION = '1.0';

// 안내 문구. 서버 문서의 문구 그대로다.
export const FAQ_CONSENT_NOTICE =
  '관련 FAQ를 찾고 답변을 만들기 위해 입력한 질문을 OpenAI로 보냅니다. 이름, 학번, 전화번호 등 개인정보는 입력하지 마세요.';

export const FAQ_CONSENT_REQUIRED_CODE = 'FAQ_OPENAI_TRANSFER_CONSENT_REQUIRED';

// 동의함은 상태가 AGREED이고 동의한 버전이 서버의 현재 버전과 같을 때뿐이다. 항목이 없거나 모양이 다르면 동의 안 함으로 본다.
export function readFaqConsentAgreed(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const { consents } = raw as { consents?: unknown };
  if (!Array.isArray(consents)) return false;
  const view = consents.find(
    (item): item is { status?: unknown; documentVersion?: unknown; currentDocumentVersion?: unknown } =>
      typeof item === 'object' && item !== null && (item as { type?: unknown }).type === FAQ_CONSENT_TYPE,
  );
  return (
    view?.status === 'AGREED' &&
    typeof view.documentVersion === 'string' &&
    view.documentVersion === view.currentDocumentVersion
  );
}
