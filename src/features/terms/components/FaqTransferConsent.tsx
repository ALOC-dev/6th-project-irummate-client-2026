import { FAQ_TRANSFER_CONSENT } from '../config/terms';
import { ConsentCheck } from './ConsentCheck';
import { PolicyDocument } from './PolicyDocument';

export interface FaqTransferConsentProps {
  checked: boolean;
  onToggle(): void;
}

// 이룸봇 첫 질문 전에 받는 국외이전 동의서와 동의 문장. 저장은 이룸봇(chat)이 질문을 보내기 직전에 한다.
export function FaqTransferConsent({ checked, onToggle }: FaqTransferConsentProps) {
  return (
    <div className="flex flex-col gap-4">
      <PolicyDocument doc={FAQ_TRANSFER_CONSENT.doc} />
      <ConsentCheck text={FAQ_TRANSFER_CONSENT.agreementText} required={false} checked={checked} onToggle={onToggle} />
    </div>
  );
}
