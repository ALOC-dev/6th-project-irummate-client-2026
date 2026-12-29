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
      className="relative aspect-[1.75] min-h-50 overflow-hidden rounded-[16px] bg-linear-150 from-(--color-blue-450) to-(--color-blue-600) text-fg-on-brand shadow-brand"
    >
      <p className="absolute top-4.5 left-5 text-caption font-extrabold tracking-[0.08em]">UNIVERSITY OF SEOUL</p>
      {/* SchoolLogo는 스스로 relative라 absolute를 함께 주면 자리가 흐트러진다. 자리는 바깥 상자로 잡는다. */}
      <div className="absolute -bottom-[10%] left-[4%] w-[40%]">
        <SchoolLogo still />
      </div>
      <div className="absolute right-5 bottom-5 flex max-w-[50%] flex-col items-end gap-2.5 text-right">
        <Avatar name={name} src={profileImageUrl ?? undefined} size={72} decorative />
        <div>
          <p className="text-title-1 font-extrabold tracking-irum-tight [overflow-wrap:anywhere]">{name}</p>
          {meta.length ? (
            <p className="mt-0.5 flex flex-wrap justify-end gap-x-1.5 break-keep text-body font-semibold [overflow-wrap:anywhere]">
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
