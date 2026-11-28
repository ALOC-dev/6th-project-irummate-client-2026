// terms 공개 API: 바깥에서 쓸 컴포넌트·훅·타입만 export
export { useTermsAgreement } from './hooks/useTermsAgreement';
export type { TermsAgreement, UseTermsAgreementOptions } from './hooks/useTermsAgreement';
export { TermsChecklist } from './components/TermsChecklist';
export type { TermsChecklistProps } from './components/TermsChecklist';
export { TermsSheet } from './components/TermsSheet';
export type { TermsSheetProps } from './components/TermsSheet';
export { PolicyDocument } from './components/PolicyDocument';
export type { PolicyDocumentProps } from './components/PolicyDocument';
export { findConsentItem } from './config/terms';
export type { ConsentItem, ConsentKey, PolicyDoc } from './config/terms';
