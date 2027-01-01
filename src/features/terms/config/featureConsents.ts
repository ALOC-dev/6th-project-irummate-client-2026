// 기능별 동의서(동의안 v2.0의 E~H). 본문은 원문 그대로이고(content/*.md), 첫 제목줄과 ☐ 동의 문장만 뺐다(ADR 0023 결정 6, ADR 0026).
// 동의 문장은 원문의 ☐ 줄에서 앞머리 "[인증 신청 시 필수]" 등을 뺀 것이다.
import certificationCollectionV1 from '../content/certification-collection-v1.0.md?raw';
import contactProvisionV1 from '../content/contact-provision-v1.0.md?raw';
import matchProfileProvisionV1 from '../content/match-profile-provision-v1.0.md?raw';
import surveyCollectionV1 from '../content/survey-collection-v1.0.md?raw';
import type { PolicyDoc } from './terms';

// 학기마다 따로 받는 동의. 이름은 서버 ConsentType과 같다.
export type FeatureConsentType =
  | 'CERTIFICATION_COLLECTION'
  | 'SURVEY_COLLECTION'
  | 'SURVEY_INTRO_COLLECTION'
  | 'MATCH_PROFILE_PROVISION';

export interface FeatureConsentItem {
  // MY 개인정보 동의 관리에 보일 이름
  label: string;
  required: boolean;
  doc: PolicyDoc;
  agreementText: string;
  // 사용자가 본 본문의 버전. 서버의 현재 버전과 다르면 409 CONSENT_VERSION_CONFLICT다.
  documentVersion: string;
  // 철회를 확인할 때 보일 결과 안내(원문 "동의 철회 시" 칸의 요약)
  withdrawNotice: string;
}

const SURVEY_DOC: PolicyDoc = { title: '생활 성향 설문 개인정보 수집·이용 동의', body: surveyCollectionV1 };

export const FEATURE_CONSENTS: Readonly<Record<FeatureConsentType, FeatureConsentItem>> = {
  CERTIFICATION_COLLECTION: {
    label: '기숙사 인증 이미지 수집·이용',
    required: true,
    doc: { title: '기숙사 인증 이미지 수집·이용 동의', body: certificationCollectionV1 },
    agreementText: '기숙사 인증 자료의 수집·이용에 동의합니다.',
    documentVersion: '1.0',
    withdrawNotice:
      '기숙사 인증이 바로 끝나고 인증 사진과 심사 기록이 삭제돼요. 진행 중인 추천과 확정 전 매칭, 연락처 제공도 종료돼요.',
  },
  SURVEY_COLLECTION: {
    label: '생활 성향 설문 수집·이용',
    required: true,
    doc: SURVEY_DOC,
    agreementText: '위 설문 필수 응답과 추천용 수치·일치율의 수집·이용에 동의합니다.',
    documentVersion: '1.0',
    withdrawNotice: '자기소개를 포함한 내 설문과 일치율이 삭제되고, 추천과 확정 전 매칭이 종료돼요.',
  },
  SURVEY_INTRO_COLLECTION: {
    label: '자기소개 수집·이용',
    required: false,
    doc: SURVEY_DOC,
    agreementText: '작성한 자기소개를 내 추천 프로필 작성·관리를 위해 수집·이용하는 데 동의합니다.',
    documentVersion: '1.0',
    withdrawNotice: '작성한 자기소개만 삭제돼요. 다른 설문 응답과 매칭 상태는 그대로예요.',
  },
  MATCH_PROFILE_PROVISION: {
    label: '추천 프로필 및 설문 답변 제공',
    required: true,
    doc: { title: '추천 프로필 및 설문 답변 제3자 제공 동의', body: matchProfileProvisionV1 },
    agreementText: '위 회원에게 내 프로필과 설문 답변을 제공하는 데 동의합니다.',
    documentVersion: '1.0',
    withdrawNotice: '새 추천과 기존 추천 카드 공개가 중단되고, 확정 전 매칭이 종료돼요. 내 설문은 그대로예요.',
  },
};

export const FEATURE_CONSENT_TYPES = Object.keys(FEATURE_CONSENTS) as FeatureConsentType[];

// 최종 확정 상대 한 명에게 하는 연락처 제공 동의(서버 CONTACT_PROVISION). 확정 건마다 따로 받아 위 목록에 넣지 않는다.
// 원문 첫 줄(학기·상대·내 정보)은 사용자가 정한 글자가 들어가므로 마크다운에 섞지 않고 화면이 글자로 그린다.
export const CONTACT_CONSENT = {
  doc: { title: '최종 확정 상대방에게 실명·전화번호 제공 동의', body: contactProvisionV1 } satisfies PolicyDoc,
  agreementText: '표시된 최종 확정 상대방에게 내 실명과 휴대전화번호를 제공하는 데 동의합니다.',
  documentVersion: '1.0',
} as const;
