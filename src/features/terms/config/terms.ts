// 가입 동의 항목과 약관 본문. 화면 컴포넌트는 이 데이터를 그리기만 한다.
// 항목은 필수 2 + 선택 2다(ADR 0010, 0022). 키 이름은 서버 동의 종류에 맞춘다.
// - termsOfService: 서버 TERMS_OF_SERVICE(가입 동의 제출에 필수로 함께 보낸다)
// - profileCollection: 서버 PROFILE_COLLECTION
// - aiCertTraining: 서버 AI_CERT_TRAINING
// - usageAnalytics: 서버 USAGE_ANALYTICS(가입 동의 제출에 넣지 않고, 제출 뒤 따로 보낸다)

export type ConsentKey = 'termsOfService' | 'profileCollection' | 'aiCertTraining' | 'usageAnalytics';

export interface PolicySection {
  heading: string;
  body: string;
}

export interface PolicyDoc {
  title: string;
  sections: readonly PolicySection[];
  // 본문을 아직 받지 않아 자리 표시 문구만 있는 문서
  placeholder?: boolean;
}

export interface ConsentItem {
  key: ConsentKey;
  required: boolean;
  label: string;
  doc: PolicyDoc;
  // 이 본문의 버전. 사용자가 본 본문의 버전으로 동의를 기록해야 해서 항목마다 둔다(ADR 0009 결정 6).
  // 본문을 고치면 이 값도 올린다. 서버의 현재 버전과 다르면 서버가 409 CONSENT_VERSION_CONFLICT로 거절한다.
  documentVersion: string;
}

// 동의서 버전의 기본값. 서버의 현재 동의서 버전(PrivacyConsentService)과 같다. 항목마다 다르게 올릴 수 있다.
export const TERMS_DOCUMENT_VERSION = '1.0';
export const TERMS_EFFECTIVE_DATE_LABEL = '시행일 2026년 9월 1일';

const PLACEHOLDER_SECTIONS: readonly PolicySection[] = [
  { heading: '안내', body: '본문을 준비하고 있어요. 확정되면 이 자리에 표시돼요.' },
];

// 이용약관 본문은 v1.6 디자인의 이용약관과 커뮤니티 이용 규칙을 합친 것이다.
const TERMS_OF_SERVICE_DOC: PolicyDoc = {
  title: '서비스 이용약관',
  sections: [
    {
      heading: '제1조 목적',
      body: '이 약관은 이룸매이트가 제공하는 기숙사 룸메이트 매칭, 매이트 모집, 채팅 서비스의 이용 조건과 절차를 정해요.',
    },
    {
      heading: '제2조 이용 자격',
      body: '서비스는 기숙사 합격 인증을 마친 재학생만 이용할 수 있어요. 인증 정보가 사실과 다르면 이용이 제한될 수 있어요.',
    },
    {
      heading: '제3조 회원의 의무',
      body: '다른 회원을 사칭하거나 허위 정보를 등록하면 안 돼요. 계정은 본인만 사용할 수 있어요.',
    },
    {
      heading: '제4조 서비스 변경 및 중단',
      body: '서비스 내용은 운영상 필요에 따라 바뀔 수 있으며, 중요한 변경은 7일 전에 공지해요.',
    },
    {
      heading: '제5조 커뮤니티 이용 규칙',
      body: '매이트 모집 글과 채팅에서 욕설, 비하, 성적 표현, 차별적인 말은 금지돼요. 공동구매는 기숙사 안에서 직접 주고받는 걸 권장해요. 선입금 요구나 외부 링크 유도는 신고해 주세요.',
    },
    {
      heading: '제6조 신고와 제재',
      body: '신고된 내용은 운영팀이 확인 후 경고, 이용 정지, 탈퇴 처리할 수 있어요.',
    },
  ],
};

const PROFILE_COLLECTION_DOC: PolicyDoc = {
  title: '개인정보 수집·이용 동의',
  sections: [
    { heading: '수집 항목', body: '이름, 나이, 성별, 전화번호, 학번, 학과, 기숙사 합격 확인 이미지, 생활 패턴 설문 응답' },
    { heading: '이용 목적', body: '본인 및 기숙사생 확인, 룸메이트 추천과 매칭, 부정 이용 방지' },
    { heading: '보유 기간', body: '회원 탈퇴 시 즉시 파기해요. 합격 확인 이미지는 검토 후 72시간 이내에 삭제해요.' },
    { heading: '동의 거부 권리', body: '동의를 거부할 수 있지만, 필수 항목이라 서비스를 이용할 수 없어요.' },
  ],
};

const AI_CERT_TRAINING_DOC: PolicyDoc = {
  title: '인증 사진 AI 학습 활용 동의',
  sections: PLACEHOLDER_SECTIONS,
  placeholder: true,
};

// 보유 기간은 팀이 정하기 전이라 자리 표시 문구를 둔다(출시 전 확정).
const USAGE_ANALYTICS_DOC: PolicyDoc = {
  title: '서비스 이용 기록 분석 동의',
  sections: [
    { heading: '수집 항목', body: '화면 방문 기록, 버튼 사용 기록, 이용 시각, 앱 버전, 기기 종류와 운영체제 버전' },
    { heading: '이용 목적', body: '서비스 이용 통계 분석, 오류와 불편한 화면 개선' },
    { heading: '보유 기간', body: '정해지면 이 자리에 표시돼요.' },
    {
      heading: '동의 거부 권리',
      body: '동의하지 않아도 서비스를 그대로 이용할 수 있어요. MY > 개인정보 설정에서 언제든 끌 수 있어요.',
    },
  ],
  placeholder: true,
};

export const CONSENT_ITEMS: readonly ConsentItem[] = [
  {
    key: 'termsOfService',
    required: true,
    label: '서비스 이용약관',
    doc: TERMS_OF_SERVICE_DOC,
    documentVersion: TERMS_DOCUMENT_VERSION,
  },
  {
    key: 'profileCollection',
    required: true,
    label: '개인정보 수집·이용 동의',
    doc: PROFILE_COLLECTION_DOC,
    documentVersion: TERMS_DOCUMENT_VERSION,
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

// 주소의 ?doc= 값처럼 바깥에서 온 문자열을 항목으로 바꾼다. 모르는 값이면 null.
export function findConsentItem(key: string | null | undefined): ConsentItem | null {
  return CONSENT_ITEMS.find((item) => item.key === key) ?? null;
}

// MY 약관 메뉴(MY-03)에서 모두에게 공개하는 문서 3종(ADR 0010 결정 6).
// 키는 화면 주소 키(app/router/paths.ts의 PolicyKey)와 같은 값이다. feature는 app을 import할 수 없어 여기서 따로 둔다.
// 선택 동의서(AI 학습 활용, 이용 기록 분석)는 여기 넣지 않고, MY 개인정보 설정에서 보여 준다.
export type PublicPolicyKey = 'tos' | 'privacy' | 'operation';

const PRIVACY_POLICY_DOC: PolicyDoc = {
  title: '개인정보 처리방침',
  sections: PLACEHOLDER_SECTIONS,
  placeholder: true,
};

// 이용약관에 합친 커뮤니티 이용 규칙의 세부(금지 행위, 신고 처리, 제재 단계). 동의를 받지 않는 열람 문서다.
const OPERATION_POLICY_DOC: PolicyDoc = {
  title: '운영정책',
  sections: PLACEHOLDER_SECTIONS,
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
