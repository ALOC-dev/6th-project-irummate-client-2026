import type { PolicyDoc } from '../config/terms';
import { PolicyMarkdown } from './PolicyMarkdown';

export interface PolicyDocumentProps {
  doc: PolicyDoc;
}

// 약관 본문. 약관 시트(ON-02), 약관 전문 화면(MY-03), 공개 약관 주소(/terms, /privacy), 로그인 안내가 함께 쓴다.
// 시행일은 본문 원문 안에 있다. 본문은 글자로만 그린다(HTML로 해석하지 않음).
export function PolicyDocument({ doc }: PolicyDocumentProps) {
  return <PolicyMarkdown source={doc.body} />;
}
