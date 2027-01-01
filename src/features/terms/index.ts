// terms 공개 API: 바깥에서 쓸 컴포넌트·훅·타입만 export
export { useSignupAgreement, useTermsAgreement } from './hooks/useTermsAgreement';
export type { TermsAgreement, UseSignupAgreementOptions, UseTermsAgreementOptions } from './hooks/useTermsAgreement';
export type { SignupConsents } from './model/consentRequest';
export { TermsChecklist } from './components/TermsChecklist';
export type { TermsChecklistProps } from './components/TermsChecklist';
export { TermsSheet } from './components/TermsSheet';
export type { TermsSheetProps } from './components/TermsSheet';
export { PolicyDocument } from './components/PolicyDocument';
export { PrivacySettingsSheet } from './components/PrivacySettingsSheet';
export type { PrivacySettingsSheetProps } from './components/PrivacySettingsSheet';
export { useAiConsent } from './hooks/useAiConsent';
export type { AiConsent } from './hooks/useAiConsent';
export type { PolicyDocumentProps } from './components/PolicyDocument';
export {
  AGE_CONFIRMATION_DOC,
  AGE_CONFIRMATION_TEXT,
  findConsentItem,
  FAQ_TRANSFER_CONSENT,
  findPublicPolicy,
  LOGIN_NOTICE_DOC,
  PUBLIC_POLICIES,
  PUBLIC_POLICY_KEYS,
} from './config/terms';
export type { ConsentItem, ConsentKey, PolicyDoc, PublicPolicyKey } from './config/terms';
export { FeatureConsentPanel } from './components/FeatureConsentPanel';
export type { FeatureConsentPanelProps } from './components/FeatureConsentPanel';
export { FaqTransferConsent } from './components/FaqTransferConsent';
export type { FaqTransferConsentProps } from './components/FaqTransferConsent';
export { SurveyIntroConsent } from './components/SurveyIntroConsent';
export { ContactConsentPanel } from './components/ContactConsentPanel';
export { useContactConsent, useFeatureConsents } from './hooks/useFeatureConsents';
export type { ContactConsent } from './hooks/useFeatureConsents';
export { FEATURE_CONSENTS } from './config/featureConsents';
export type { FeatureConsentType } from './config/featureConsents';
