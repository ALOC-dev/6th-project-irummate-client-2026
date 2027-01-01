// 가입 동의 항목과 약관 본문. 화면 컴포넌트는 이 데이터를 그리기만 한다.
// 본문은 동의안 v2.0 원문(content/*.md, ADR 0023)이다. 항목은 필수 2 + 비활성 선택 2다(ADR 0010, 0022). 키 이름은 서버 동의 종류에 맞춘다.
// AI FAQ 국외이전(서버 FAQ_OPENAI_TRANSFER)은 이룸봇 첫 질문 때 받고 MY 개인정보 동의 관리에서 철회만 해서 CONSENT_ITEMS에 넣지 않는다(아래 FAQ_TRANSFER_CONSENT).
// - termsOfService: 서버 TERMS_OF_SERVICE(가입 동의 제출에 필수로 함께 보낸다)
// - profileCollection: 서버 PROFILE_COLLECTION
// - aiCertTraining: 서버 AI_CERT_TRAINING(v2.0부터 비활성, 철회만)
// - usageAnalytics: 서버 USAGE_ANALYTICS(v2.0부터 비활성, 철회만)
// - ageConfirmation: 만 14세 이상 확인. 서버 동의 종류가 아니라 가입 요청의 ageConfirmed로 보낸다(ADR 0024). CONSENT_ITEMS에 넣지 않는다.

import ageConfirmationV1 from '../content/age-confirmation-v1.0.md?raw';
import privacyPolicyV2 from '../content/privacy-policy-v2.0.md?raw';
import profileCollectionV2 from '../content/profile-collection-v2.0.md?raw';
import socialLoginNotice from '../content/social-login-notice.md?raw';
import termsOfServiceV2 from '../content/terms-of-service-v2.0.md?raw';

export type ConsentKey = 'termsOfService' | 'profileCollection' | 'aiCertTraining' | 'usageAnalytics' | 'ageConfirmation';
// 서버 동의 종류(ConsentType)가 있는 항목
export type ServerConsentKey = Exclude<ConsentKey, 'ageConfirmation'>;

export interface PolicyDoc {
  title: string;
  // 본문 원문(마크다운). 서버 팀이 준 문구를 고치지 않고 그대로 둔다(content/*.md). PolicyDocument가 그린다.
  body: string;
  // 본문을 아직 받지 않아 자리 표시 문구만 있는 문서
  placeholder?: boolean;
}

export interface ConsentItem {
  key: ConsentKey;
  required: boolean;
  label: string;
  doc: PolicyDoc;
  // 본문 끝의 동의 문장(원문의 ☐ 줄). 약관 시트의 "동의" 버튼 위에 보인다. 자리 표시 문서는 없다.
  agreementText?: string;
  // 이 본문의 버전. 사용자가 본 본문의 버전으로 동의를 기록해야 해서 항목마다 둔다(ADR 0009 결정 6).
  // 본문을 고치면 이 값도 올린다. 서버의 현재 버전과 다르면 서버가 409 CONSENT_VERSION_CONFLICT로 거절한다.
  documentVersion: string;
}

// 동의안 v1.0의 버전. 철회만 받는 비활성 항목(AI 학습·이용 기록 분석)이 이 값을 쓴다.
export const TERMS_DOCUMENT_VERSION = '1.0';
// 동의안 v2.0(2027-01-01 시행): 이용약관·기본 개인정보 수집. 서버 PrivacyConsentService의 현재 버전과 같다.
export const REQUIRED_CONSENT_DOCUMENT_VERSION = '2.0';

const PLACEHOLDER_BODY = '본문을 준비하고 있어요. 확정되면 이 자리에 표시돼요.';

const TERMS_OF_SERVICE_DOC: PolicyDoc = {
  title: '서비스 이용약관',
  body: termsOfServiceV2,
};

const PROFILE_COLLECTION_DOC: PolicyDoc = {
  title: '개인정보 수집·이용 동의',
  body: profileCollectionV2,
};

// v2.0부터 비활성(새 동의 없음, 철회만). 기존 동의자의 MY 개인정보 동의 관리에서 열람용으로 남긴다.
const AI_CERT_TRAINING_DOC: PolicyDoc = {
  title: '인증 사진 AI 학습 활용 동의',
  body: PLACEHOLDER_BODY,
  placeholder: true,
};

// v2.0부터 비활성(새 동의 없음, 철회만). 기존 동의자의 MY 개인정보 동의 관리에서 열람용으로 남긴다.
const USAGE_ANALYTICS_DOC: PolicyDoc = {
  title: '서비스 이용 기록 분석 동의',
  body: [
    '### 수집 항목',
    '화면 방문 기록, 버튼 사용 기록, 이용 시각, 앱 버전, 기기 종류와 운영체제 버전',
    '### 이용 목적',
    '서비스 이용 통계 분석, 오류와 불편한 화면 개선',
    '### 보유 기간',
    '정해지면 이 자리에 표시돼요.',
    '### 동의 거부 권리',
    '동의하지 않아도 서비스를 그대로 이용할 수 있어요. MY > 개인정보 동의 관리에서 언제든 끌 수 있어요.',
  ].join('\n\n'),
  placeholder: true,
};

export const CONSENT_ITEMS: readonly ConsentItem[] = [
  {
    key: 'termsOfService',
    required: true,
    label: '서비스 이용약관',
    doc: TERMS_OF_SERVICE_DOC,
    agreementText: '이룸매이트 서비스 이용약관에 동의합니다.',
    documentVersion: REQUIRED_CONSENT_DOCUMENT_VERSION,
  },
  {
    key: 'profileCollection',
    required: true,
    label: '개인정보 수집·이용 동의',
    doc: PROFILE_COLLECTION_DOC,
    agreementText: '위 필수 개인정보의 수집·이용에 동의합니다.',
    documentVersion: REQUIRED_CONSENT_DOCUMENT_VERSION,
  },
  {
    key: 'aiCertTraining',
    required: false,
    label: '인증 사진 AI 학습 활용 동의',
    doc: AI_CERT_TRAINING_DOC,
    documentVersion: TERMS_DOCUMENT_VERSION,
  },
  {
    key: 'usageAnalytics',
    required: false,
    label: '서비스 이용 기록 분석 동의',
    doc: USAGE_ANALYTICS_DOC,
    documentVersion: TERMS_DOCUMENT_VERSION,
  },
];

// 필수 동의 항목. 동의안 v2.0부터 AI 학습·이용 기록 분석은 서버에서 비활성이라 새로 받지 않는다.
// 두 항목은 기존에 동의한 사람의 철회(MY 개인정보 동의 관리)와 동의서 열람을 위해 CONSENT_ITEMS에 남긴다.
// 기존 회원의 약관 재동의 화면(/onboarding/terms)이 이 항목을 받는다.
export const SIGNUP_CONSENT_ITEMS: readonly ConsentItem[] = CONSENT_ITEMS.filter((item) => item.required);

// 처리방침 원문에서 한 절의 본문(제목 줄 다음부터 다음 절 제목 전까지)을 꺼낸다. 원문이 바뀌어 절을 못 찾으면 바로 알 수 있게 멈춘다.
function policySection(markdown: string, heading: string, nextHeading: string): string {
  const start = markdown.indexOf(heading);
  const end = markdown.indexOf(nextHeading, start);
  if (start < 0 || end < 0) throw new Error(`처리방침에서 "${heading}" 절을 찾지 못했습니다.`);
  return markdown.slice(markdown.indexOf('\n', start) + 1, end).trim();
}

// AI FAQ 국외이전(서버 FAQ_OPENAI_TRANSFER). 처리방침 원문이 철회 경로를 "마이페이지 → 개인정보 동의 관리 → AI FAQ 국외이전"으로 적으므로 이름을 그대로 쓴다.
// 본문은 처리방침 제4항 2. ①의 원문이다. 버전은 서버 현재 안내문 버전이고 chat의 FAQ_CONSENT_DOCUMENT_VERSION과 같다.
export const FAQ_TRANSFER_CONSENT = {
  label: 'AI FAQ 국외이전',
  doc: {
    title: 'AI FAQ 국외이전',
    body: policySection(privacyPolicyV2, '#### ① AI FAQ 챗봇 국외 이전', '#### ②'),
  } satisfies PolicyDoc,
  documentVersion: '1.0',
} as const;

// 만 14세 이상 확인(동의안 A). 본문은 원문 그대로이고 체크 문장은 원문의 ☐ 줄에서 앞머리 "[가입 필수]"만 뺐다.
export const AGE_CONFIRMATION_TEXT = '저는 만 14세 이상입니다.';
export const AGE_CONFIRMATION_DOC: PolicyDoc = {
  title: '이용 연령 확인',
  body: ageConfirmationV1,
};
// 서버 AGE_DOCUMENT_VERSION과 같다(auth의 AGE_DOCUMENT_VERSION).
export const AGE_DOCUMENT_VERSION = '1.0';

const AGE_CONFIRMATION_ITEM: ConsentItem = {
  key: 'ageConfirmation',
  required: true,
  label: '만 14세 이상입니다',
  doc: AGE_CONFIRMATION_DOC,
  agreementText: AGE_CONFIRMATION_TEXT,
  documentVersion: AGE_DOCUMENT_VERSION,
};

// 신규 회원 가입 화면(/signup)에서 받는 항목: 만 14세 확인 + 필수 동의 2개(이슈 #160).
export const NEW_MEMBER_SIGNUP_ITEMS: readonly ConsentItem[] = [AGE_CONFIRMATION_ITEM, ...SIGNUP_CONSENT_ITEMS];

// 주소의 ?doc= 값처럼 바깥에서 온 문자열을 항목으로 바꾼다. 모르는 값이면 null.
export function findConsentItem(key: string | null | undefined): ConsentItem | null {
  return [...CONSENT_ITEMS, AGE_CONFIRMATION_ITEM].find((item) => item.key === key) ?? null;
}

// MY 약관 메뉴(MY-03)에서 모두에게 공개하는 문서 3종(ADR 0010 결정 6).
// 키는 화면 주소 키(app/router/paths.ts의 PolicyKey)와 같은 값이다. feature는 app을 import할 수 없어 여기서 따로 둔다.
// 선택 동의서(AI 학습 활용, 이용 기록 분석, AI FAQ 국외이전)는 여기 넣지 않고, MY 개인정보 동의 관리에서 보여 준다.
export type PublicPolicyKey = 'tos' | 'privacy' | 'operation';

// 공개 주소 /privacy와 MY 약관 메뉴가 함께 보여 준다. 제5항 제목 앞에 책갈피(#delete-account)가 있다(구글 플레이 계정 삭제 주소).
const PRIVACY_POLICY_DOC: PolicyDoc = {
  title: '개인정보 처리방침',
  body: privacyPolicyV2,
};

// 이용약관에 합친 커뮤니티 이용 규칙의 세부(금지 행위, 신고 처리, 제재 단계). 동의를 받지 않는 열람 문서다.
const OPERATION_POLICY_DOC: PolicyDoc = {
  title: '운영정책',
  body: PLACEHOLDER_BODY,
  placeholder: true,
};

export const PUBLIC_POLICIES: Readonly<Record<PublicPolicyKey, PolicyDoc>> = {
  tos: TERMS_OF_SERVICE_DOC,
  privacy: PRIVACY_POLICY_DOC,
  operation: OPERATION_POLICY_DOC,
};

export const PUBLIC_POLICY_KEYS: readonly PublicPolicyKey[] = ['tos', 'privacy', 'operation'];

// 주소의 약관 키처럼 바깥에서 온 문자열을 문서로 바꾼다. 모르는 값이면 null.
export function findPublicPolicy(key: string | null | undefined): PolicyDoc | null {
  const found = PUBLIC_POLICY_KEYS.find((item) => item === key);
  return found ? PUBLIC_POLICIES[found] : null;
}

// 로그인 화면(ON-01)의 안내: 만 14세 이상 이용 연령 확인(동의안 A, 버전 1.0)과 소셜 로그인 시 처리 안내(B).
// 로그인 화면의 "로그인 전 안내 보기" 시트. 소셜 로그인 시 안내(동의안 B) 전문이다.
// 만 14세 확인은 가입할 때 받으므로(ADR 0024) 이용 연령 확인(동의안 A)은 가입 화면의 항목 시트에서 연다.
export const LOGIN_NOTICE_DOC: PolicyDoc = {
  title: '로그인 전 안내',
  body: socialLoginNotice,
};
