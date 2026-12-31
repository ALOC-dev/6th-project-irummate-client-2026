// verification 공개 API: 바깥에서 쓸 컴포넌트·훅·타입만 export
export { ProofUploader, type ProofUploaderProps } from './components/ProofUploader';
export { ProofExampleSheet, type ProofExampleSheetProps } from './components/ProofExampleSheet';
export { ProofPrivacyNote } from './components/ProofPrivacyNote';
export { useSubmitProof, type SubmitProof, type UseSubmitProofOptions } from './hooks/useSubmitProof';
export { useVerificationStatus, verificationQueryKeys } from './hooks/useVerificationStatus';
export { PROOF_LIMIT_HINT } from './config/proofLimits';
export { checkProofFile, type ProofFileCheck } from './model/proofFile';
export { toVerificationView, type ProofStatus, type VerificationView } from './model/verificationState';
