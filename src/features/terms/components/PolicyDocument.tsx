import { TERMS_EFFECTIVE_DATE_LABEL, type PolicyDoc } from '../config/terms';

export interface PolicyDocumentProps {
  doc: PolicyDoc;
}

// 약관 본문: 조항 제목과 본문, 시행일. 약관 시트(ON-02)와 약관 전문 화면(MY-03)이 함께 쓴다.
// 본문은 글자로만 그린다(HTML로 해석하지 않음).
export function PolicyDocument({ doc }: PolicyDocumentProps) {
  return (
    <div className="flex flex-col gap-3.5">
      {doc.sections.map((section) => (
        <section key={section.heading}>
          <h3 className="mb-1 text-body-sm font-bold text-fg-strong">{section.heading}</h3>
          <p className="text-body-sm text-fg-body">{section.body}</p>
        </section>
      ))}
      {doc.placeholder ? null : <p className="text-caption text-fg-subtle">{TERMS_EFFECTIVE_DATE_LABEL}</p>}
    </div>
  );
}
