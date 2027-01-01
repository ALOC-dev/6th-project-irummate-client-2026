// profile 공개 API: 바깥에서 쓸 컴포넌트·훅·타입만 export
export { BasicInfoFields, type BasicInfoFieldsProps } from './components/BasicInfoFields';
export { StudentIdCard, type StudentIdCardProps } from './components/StudentIdCard';
export { ProfileAvatarSheet, type ProfileAvatarSheetProps } from './components/ProfileAvatarSheet';
export { DEPARTMENTS, type Department } from './config/departments';
export { useMyProfile, profileQueryKeys } from './hooks/useMyProfile';
export {
  usePhoneVerification,
  type PhoneVerification,
  type UsePhoneVerificationOptions,
} from './hooks/usePhoneVerification';
export {
  clearBasicInfoDraft,
  useKeepBasicInfoDraft,
  useRestoredBasicInfo,
  type RestoredBasicInfo,
  type UseKeepBasicInfoDraftOptions,
} from './hooks/useBasicInfoDraft';
export { useSaveBasicInfo, type SaveBasicInfo, type UseSaveBasicInfoOptions } from './hooks/useSaveBasicInfo';
export type { MyProfile } from './api/profileApi';
export {
  BASIC_INFO_MESSAGES,
  EMPTY_BASIC_INFO,
  isBasicInfoComplete,
  validateBasicInfo,
  type BasicInfoErrors,
  type BasicInfoField,
  type BasicInfoForm,
  type Gender,
} from './model/basicInfoSchema';
export { formatAge, formatName, formatPhoneNumber, formatStudentId } from './model/inputFormatters';
export { NicknameInput, type NicknameInputProps } from './components/NicknameInput';
export { useSaveNickname, type SaveNickname, type UseSaveNicknameOptions } from './hooks/useSaveNickname';
export {
  isNicknameReady,
  NICKNAME_MAX,
  NICKNAME_MESSAGES,
  NICKNAME_MIN,
  normalizeNickname,
  roParticle,
  validateNickname,
} from './model/nicknameSchema';
