import { adminHandlers } from './admin';
import { adminOperationsHandlers } from './adminOperations';
import { adminScheduleHandlers } from './adminSchedules';
import { authHandlers } from './auth';
import { blockHandlers } from './block';
import { chatHandlers } from './chat';
import { dormHandlers } from './dorm';
import { matePostHandlers } from './mate-post';
import { notificationHandlers } from './notification';
import { phoneVerificationHandlers } from './phoneVerification';
import { profileHandlers } from './profile';
import { reportHandlers } from './report';
import { roommateHandlers } from './roommate';
import { termsHandlers } from './terms';
import { verificationHandlers } from './verification';

// feature 11개의 핸들러 자리. 등록은 끝냈으므로 각자 자기 feature 파일만 고친다.
export const handlers = [
  ...authHandlers,
  ...termsHandlers,
  ...profileHandlers,
  ...phoneVerificationHandlers,
  ...verificationHandlers,
  ...roommateHandlers,
  ...adminHandlers,
  ...adminOperationsHandlers,
  ...adminScheduleHandlers,
  ...dormHandlers,
  ...matePostHandlers,
  ...chatHandlers,
  ...notificationHandlers,
  ...reportHandlers,
  ...blockHandlers,
];
