import { profileAvatarSrc } from '@shared/lib';
import { Avatar, Icon, SchoolLogo } from '@shared/ui';

import type { BasicInfoForm } from '../model/basicInfoSchema';
import { studentMetaLabel } from '../model/studentIdCard';

export interface StudentIdCardProps {
  // 저장된 기본 정보. 아직 불러오지 못했으면 null(이름 자리에 닉네임을 쓴다).
  basicInfo: BasicInfoForm | null;
  nickname: string;
  // 서버 값. 이루매 파일 이름이 아니면(비어 있음, 카카오 사진 URL) 기본 이루매를 보인다.
  profileImageUrl: string | null;
  // 주면 사진이 "프로필 사진 바꾸기" 버튼이 된다.
  onEditAvatar?(): void;
}

// MY 학생증 카드(v1.6 MY-01 앞면). 기본 정보는 조회만 한다: 수정 버튼과 뒷면은 두지 않는다(ADR 0011 결정 7).
// 프로필 사진(이루매)만 사진을 눌러 바꿀 수 있다.
// 크기는 모두 카드 폭 기준(cqw)이다. 기기 폭이 달라도 같은 비율로 보인다(시안 기준 카드 폭 350px에서 1cqw = 3.5px).
// 칸 나누기: 로고는 왼쪽 아래 42%, 사진·글자는 오른쪽 44cqw 안에 둔다. 학과는 2줄까지, 이름은 1줄까지 보이고 넘치면 말줄임한다.
export function StudentIdCard({ basicInfo, nickname, profileImageUrl, onEditAvatar }: StudentIdCardProps) {
  const name = basicInfo?.realName || nickname;
  const { department, admissionYear } = basicInfo
    ? studentMetaLabel(basicInfo.department, basicInfo.studentId)
    : { department: null, admissionYear: null };

  return (
    <section
      aria-label="학생증 프로필"
      className="@container relative aspect-[1.75] overflow-hidden rounded-[16px] bg-linear-150 from-(--color-blue-450) to-(--color-blue-600) text-fg-on-brand shadow-brand"
    >
      <p className="absolute top-[5.1cqw] left-[5.7cqw] text-[3.4cqw] leading-none font-extrabold tracking-[0.08em]">UNIVERSITY OF SEOUL</p>
      {/* SchoolLogo는 스스로 relative라 absolute를 함께 주면 자리가 흐트러진다. 자리는 바깥 상자로 잡는다. */}
      {/* 실제 학생증 배치: 로고는 왼쪽 아래, 아래는 카드 경계에서 조금(높이의 5%) 잘린다.
          이 카드는 실제 학생증보다 가로가 길어서, 로고를 라벨보다 조금 왼쪽에 두고 가로로만 1.08배 늘린다(왼쪽 끝 기준). */}
      <div className="absolute -bottom-[5%] left-[3.5cqw] w-[42%] origin-left scale-x-[1.08]">
        <SchoolLogo still />
      </div>
      <div className="absolute top-[5.1cqw] right-[5.7cqw] bottom-[5.7cqw] flex w-[44cqw] flex-col items-end justify-end gap-[2.8cqw] text-right">
        {onEditAvatar ? (
          <button
            type="button"
            aria-label="프로필 사진 바꾸기"
            onClick={onEditAvatar}
            className="relative shrink-0 rounded-avatar transition-transform active:scale-95 focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
          >
            <AvatarFrame name={name} profileImageUrl={profileImageUrl} />
            <span className="absolute -right-[1.4cqw] -bottom-[1.4cqw] flex size-[7.4cqw] items-center justify-center rounded-pill bg-fg-on-brand text-primary shadow-brand">
              <Icon name="pencil" className="size-[4cqw]" />
            </span>
          </button>
        ) : (
          <AvatarFrame name={name} profileImageUrl={profileImageUrl} />
        )}
        <div className="w-full min-w-0">
          <p className="truncate text-[6.85cqw] leading-[1.2] font-extrabold tracking-irum-tight">{name}</p>
          {department || admissionYear ? (
            <p className="mt-[0.6cqw] line-clamp-2 text-[3.9cqw] leading-[1.3] font-semibold break-keep">
              {department ? <span className="text-fg-on-brand">{department}</span> : null}
              {department && admissionYear ? ' ' : null}
              {admissionYear ? <span className="whitespace-nowrap text-fg-on-brand/65">{admissionYear}</span> : null}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

// 흰 테두리는 흰 바탕 + 안쪽 여백으로 만든다. ring(바깥 그림자)으로 두르면 사진 가장자리와 테두리 사이로 파란 바탕이 비친다.
function AvatarFrame({ name, profileImageUrl }: { name: string; profileImageUrl: string | null }) {
  return (
    <span className="block size-[20.5cqw] shrink-0 rounded-avatar bg-fg-on-brand p-[0.85cqw]">
      <Avatar name={name} src={profileAvatarSrc(profileImageUrl)} decorative className="size-full!" />
    </span>
  );
}
