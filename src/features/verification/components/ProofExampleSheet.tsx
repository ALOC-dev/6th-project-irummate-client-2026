import { BottomSheet, Button, MetaLine } from '@shared/ui';

export interface ProofExampleSheetProps {
  open: boolean;
  // 닫기(바깥 누르기·닫기 버튼·Esc). 페이지는 기록 뒤로가기로 닫는다.
  onClose(): void;
}

const HIGHLIGHT = 'justify-self-start rounded-xs px-1.5 -ml-1.5 py-px ring-2 ring-inset ring-coral-500';

// 인증 사진 예시 시트. 예시 그림은 이미지가 아니라 마크업이라 글자 확대에도 선명하다.
export function ProofExampleSheet({ open, onClose }: ProofExampleSheetProps) {
  return (
    <BottomSheet
      open={open}
      title="이렇게 캡처해 주세요"
      onClose={onClose}
      footer={
        <Button size="lg" fullWidth onClick={onClose}>
          확인했어요
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-sheet bg-ink-900/5 p-3.5" role="img" aria-label="이름과 합격 결과가 보이는 캡처 예시">
          <div className="overflow-hidden rounded-md bg-glass-input shadow-xs">
            <div className="bg-ink-800 px-3.5 py-2.5 text-caption font-semibold text-fg-on-brand">
              <MetaLine items={['대학 행정', '생활관 입사 신청 결과']} accentClassName="text-fg-on-brand/60" />
            </div>
            <div className="grid grid-cols-[56px_1fr] items-center gap-y-2 px-3.5 py-3 text-[13px]">
              <span className="text-fg-muted">이름</span>
              <span className={`${HIGHLIGHT} font-bold text-fg-strong`}>김이룸</span>
              <span className="text-fg-muted">학번</span>
              <span className="text-fg-strong">2024******</span>
              <span className="text-fg-muted">생활관</span>
              <MetaLine items={['2인실', '2학기']} accent="strong" className="text-fg-muted" />
              <span className="text-fg-muted">결과</span>
              <span className={`${HIGHLIGHT} font-extrabold text-primary`}>합격</span>
            </div>
          </div>
        </div>
        <ul className="flex flex-col gap-2.5 text-body-sm leading-[21px] text-fg-body">
          <li className="flex gap-2">
            <span className="text-primary" aria-hidden="true">✓</span>
            <span>
              <b className="text-fg-strong">이름</b>과 <b className="text-fg-strong">합격 결과</b>가 한 화면에 보이게
              캡처해요
            </span>
          </li>
          <li className="flex gap-2">
            <span className="text-primary" aria-hidden="true">✓</span>
            <span>학번 일부나 다른 개인정보는 가려도 괜찮아요</span>
          </li>
          <li className="flex gap-2">
            <span className="text-coral-500" aria-hidden="true">✕</span>
            <span>다른 사람의 화면이나 편집한 이미지는 인증되지 않아요</span>
          </li>
        </ul>
      </div>
    </BottomSheet>
  );
}
