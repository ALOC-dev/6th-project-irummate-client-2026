import { BottomSheet, Button } from '@shared/ui';

import type { ConsentItem, ConsentKey } from '../config/terms';
import { PolicyDocument } from './PolicyDocument';

export interface TermsSheetProps {
  // 열 항목. null이면 닫힘. 페이지가 주소의 ?doc= 값으로 정한다.
  item: ConsentItem | null;
  // 닫기(바깥 누르기·닫기 버튼·Esc). 페이지는 기록 뒤로가기로 닫는다.
  onClose(): void;
  // "동의": 그 항목을 켜고 시트를 닫는다(끄지는 않음).
  onAgree(key: ConsentKey): void;
}

// 약관 시트: 공통 BottomSheet 안에 약관 본문, 원문의 동의 문장, "동의" 버튼.
export function TermsSheet({ item, onClose, onAgree }: TermsSheetProps) {
  return (
    <BottomSheet
      open={item !== null}
      title={item?.doc.title ?? ''}
      onClose={onClose}
      footer={
        item ? (
          <div className="flex flex-col gap-2.5">
            {/* 동의 문장은 시트 제목이 아니라 위 본문 카드의 글자 시작선(카드 안쪽 여백 18px)에 맞춘다. */}
            {item.agreementText ? (
              <p className="px-4.5 text-body-sm font-bold break-keep text-fg-strong">{item.agreementText}</p>
            ) : null}
            <Button size="lg" fullWidth onClick={() => onAgree(item.key)}>
              동의
            </Button>
          </div>
        ) : null
      }
    >
      {item ? <PolicyDocument doc={item.doc} /> : null}
    </BottomSheet>
  );
}
