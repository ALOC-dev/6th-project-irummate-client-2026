import { Avatar, SchoolLogo } from '@shared/ui';

import type { BasicInfoForm } from '../model/basicInfoSchema';
import { studentMetaLabel } from '../model/studentIdCard';

export interface StudentIdCardProps {
  // 저장된 기본 정보. 아직 불러오지 못했으면 null(이름 자리에 닉네임을 쓴다).
  basicInfo: BasicInfoForm | null;
  nickname: string;
  profileImageUrl: string | null;
}

// MY 학생증 카드(v1.6 MY-01 앞면). 조회만 한다: 수정 버튼과 뒷면은 두지 않는다(ADR 0011 결정 7).
export function StudentIdCard({ basicInfo, nickname, profileImageUrl }: StudentIdCardProps) {
  const name = basicInfo?.realName || nickname;
  const meta = basicInfo ? studentMetaLabel(basicInfo.department, basicInfo.studentId) : [];

  return (
    <section
      aria-label="학생증 프로필"
      className="relative aspect-[1.75] overflow-hidden rounded-[16px] bg-linear-150 from-(--color-blue-450) to-(--color-blue-600) text-fg-on-brand shadow-brand"
    >
      <p className="absolute top-4.5 left-5 text-caption font-extrabold tracking-[0.08em]">UNIVERSITY OF SEOUL</p>
      <SchoolLogo still className="absolute -bottom-[12%] left-[4%] w-[54%]" />
      <div className="absolute right-5 bottom-5 flex flex-col items-end gap-2.5 text-right">
        <div className="rounded-pill ring-3 ring-fg-on-brand/90">
          <Avatar name={name} src={profileImageUrl ?? undefined} size={72} decorative />
        </div>
        <div>
          <p className="text-title-1 font-extrabold tracking-irum-tight">{name}</p>
          {meta.length ? (
            <p className="mt-0.5 flex flex-wrap justify-end gap-x-1.5 text-body font-semibold">
              {meta.map((part, index) => (
                <span key={part} className={index === 0 ? 'text-fg-on-brand' : 'text-fg-on-brand/65'}>{part}</span>
              ))}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
