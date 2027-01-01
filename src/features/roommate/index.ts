// roommate 공개 API: 바깥에서 쓸 컴포넌트·훅·타입만 export
// 화면 컴포넌트는 화면 PR마다 더한다.
export { MatchTabView, type MatchTabViewProps } from './components/MatchTabView';
export { RoommateIcon, type RoommateIconName } from './components/RoommateIcon';
export { FinalConfirmPanel, type ContactConsentSlot, type FinalConfirmPanelProps } from './components/FinalConfirmPanel';
export { SurveyForm, type SurveyFormProps, type SurveyResult } from './components/survey/SurveyForm';
export { SurveyDeletePanel } from './components/survey/SurveyDeletePanel';
export { surveyDraftStorage } from './model/surveyDraftStorage';
export { SURVEY_COPY } from './config/surveyCopy';
export {
  MateProfileView,
  type MateProfileViewProps,
  type RejectConfirm,
} from './components/profile/MateProfileView';
export { type ProfileTab } from './components/profile/ProfileTabs';
export { PROFILE_COPY } from './config/profileCopy';
export { MatchResultView, type MatchResultViewProps } from './components/result/MatchResultView';
export { RESULT_COPY } from './config/resultCopy';
export { useMatchingPhase, type MatchingPhaseState } from './hooks/useMatchingPhase';
export {
  useForgetMate,
  useHasConfirmedMate,
  useRecommendations,
  type Recommendations,
  type UseRecommendationsOptions,
} from './hooks/useRecommendations';
export { useMateProfile, type MateProfileState } from './hooks/useMateProfile';
export {
  useConfirmedContact,
  useConfirmMatch,
  useMatchReaction,
  useRequestTodayMatch,
  type ReactionInput,
} from './hooks/useMatchActions';
export { useMySurvey, useSaveSurvey, type SaveSurveyInput } from './hooks/useSurvey';
export { isStaleReaction, type MatchingBlock } from './model/matchingBlock';
export { roommateQueryKeys } from './api/queryKeys';
export { MATCHING_ERROR_CODES, type ConfirmedContact, type MatchReaction } from './api/matchingApi';
export { SURVEY_ERROR_CODES, type MySurvey } from './api/surveyApi';
export {
  answerLabel,
  IMPORTANT_MAX,
  IMPORTANT_MIN,
  INTRODUCE_MAX_LENGTH,
  SURVEY_FIELD_LABELS,
  SURVEY_STEPS,
  type SurveyOption,
  type SurveyStep,
} from './config/surveyQuestions';
export { type MatchCard, type PreferredAnswer, type SurveyAnswerField } from './model/matchCard';
export {
  CLOSED_NOTICE,
  REJECTED_BY_OTHER_NOTICE,
  toReactionView,
  type PrimaryAction,
  type ReactionView,
  type Relation,
  type RejectAction,
} from './model/reactionState';
export { groupRecommendations, type LikeFilter, type RecommendationGroups } from './model/recommendationGroups';
export { revealedCards } from './model/revealedCards';
export { displayScore, importantMatch, scoreLabel, type ImportantMatch, type ScoreLabel } from './model/compatibility';
export { ddayLabel } from './model/applicationDeadline';
export { preservedIndex } from './model/preservedIndex';
export {
  EMPTY_SURVEY_DRAFT,
  firstIncompleteStep,
  isStepComplete,
  toggleImportant,
  toSurveyRequest,
  type SmokingStatus,
  type SurveyDraft,
} from './model/surveyAnswers';
export {
  canEditSurvey,
  canSubmitSurvey,
  matchingPhase,
  type MatchingPeriod,
  type MatchingPhase,
} from './model/matchingPhase';
