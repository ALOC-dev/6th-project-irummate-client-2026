// 인증 사진 AI 학습 활용 동의(서버 AI_CERT_TRAINING) 상태 읽기.
// 서버 동의 기록 응답(GET /api/privacy/consents/me)의 consents 목록에서 이 항목만 본다.
// 켜짐은 "AGREED"일 때뿐이다. 고르지 않음·거부·철회·모르는 값은 모두 꺼짐으로 본다(선택 동의의 기본값은 꺼짐).
import { findConsentView } from './consentView';

export const AI_CONSENT_TYPE = 'AI_CERT_TRAINING';

export function readAiConsentAgreed(raw: unknown): boolean {
  return findConsentView(raw, AI_CONSENT_TYPE)?.status === 'AGREED';
}

// 선택 동의 변경(PUT /api/privacy/consents/{type})의 동작. 서버는 선택 동의에 DECLINE을 받지 않는다.
export type OptionalConsentAction = 'AGREE' | 'WITHDRAW';
export type AiConsentAction = OptionalConsentAction;

export function toOptionalConsentAction(agreed: boolean): OptionalConsentAction {
  return agreed ? 'AGREE' : 'WITHDRAW';
}

export const toAiConsentAction: (agreed: boolean) => AiConsentAction = toOptionalConsentAction;
