// 인증 사진 AI 학습 활용 동의(서버 AI_CERT_TRAINING) 상태 읽기.
// 서버 동의 기록 응답(GET /api/privacy/consents/me)의 consents 목록에서 이 항목만 본다.
// 켜짐은 "AGREED"일 때뿐이다. 고르지 않음·거부·철회·모르는 값은 모두 꺼짐으로 본다(선택 동의의 기본값은 꺼짐).
export const AI_CONSENT_TYPE = 'AI_CERT_TRAINING';

export function readAiConsentAgreed(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const { consents } = raw as { consents?: unknown };
  if (!Array.isArray(consents)) return false;
  const view = consents.find(
    (item): item is { type: string; status?: unknown } =>
      typeof item === 'object' && item !== null && (item as { type?: unknown }).type === AI_CONSENT_TYPE,
  );
  return view?.status === 'AGREED';
}

export type AiConsentAction = 'AGREE' | 'WITHDRAW';

export function toAiConsentAction(agreed: boolean): AiConsentAction {
  return agreed ? 'AGREE' : 'WITHDRAW';
}
