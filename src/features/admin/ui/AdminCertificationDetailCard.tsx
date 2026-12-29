import { useState } from 'react';

import { Button, GlassCard } from '@shared/ui';

import type { AdminCertificationDetail } from '../api/adminCertificationApi';
import { ADMIN_CERTIFICATION_STATUS_LABELS } from '../model/adminCertificationDisplay';
import { formatAdminDate } from '../model/adminUserDisplay';

export interface AdminCertificationDetailCardProps {
  certification: AdminCertificationDetail;
  // 사진 주소(5분)가 만료돼 못 불러왔을 때 상세를 다시 받아 새 주소를 얻는다.
  onReloadImage(): void;
  reloading: boolean;
}

// AD-04 인증 상세: 인증 사진과 요청 정보. 심사가 끝나면 서버가 사진을 지우므로 사진 자리에 안내만 남는다.
export function AdminCertificationDetailCard({ certification, onReloadImage, reloading }: AdminCertificationDetailCardProps) {
  const rows: Array<[string, string]> = [
    ['닉네임', certification.nickname ?? '정하지 않음'],
    ['학기', certification.semester || '-'],
    ['상태', ADMIN_CERTIFICATION_STATUS_LABELS[certification.status]],
    ['요청일', formatAdminDate(certification.createdAt)],
    ['심사일', formatAdminDate(certification.reviewedAt)],
    ['인증 만료일', formatAdminDate(certification.expiresAt)],
  ];
  if (certification.adminComment) rows.push(['반려 사유', certification.adminComment]);

  return (
    <GlassCard className="flex flex-col gap-4">
      <CertificationImage
        imageUrl={certification.imageUrl}
        reviewed={certification.status !== 'PENDING'}
        onReload={onReloadImage}
        reloading={reloading}
      />
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-body-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-fg-muted">{label}</dt>
            <dd className="m-0 min-w-0 break-all text-fg-strong">{value}</dd>
          </div>
        ))}
      </dl>
    </GlassCard>
  );
}

interface CertificationImageProps {
  imageUrl: string | null;
  reviewed: boolean;
  onReload(): void;
  reloading: boolean;
}

function CertificationImage({ imageUrl, reviewed, onReload, reloading }: CertificationImageProps) {
  // 못 불러온 주소를 기억한다. 다시 받아 주소가 바뀌면 자동으로 새 사진을 그린다.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (!imageUrl) {
    return (
      <p className="m-0 rounded-xl bg-glass-soft px-4 py-8 text-center text-body-sm text-fg-muted">
        {reviewed ? '심사가 끝나 인증 사진이 지워졌어요' : '인증 사진이 없어요'}
      </p>
    );
  }
  if (failedUrl === imageUrl) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl bg-glass-soft px-4 py-8">
        <p className="m-0 text-body-sm text-fg-muted">인증 사진을 불러오지 못했어요</p>
        <Button variant="secondary" size="sm" loading={reloading} loadingLabel="불러오는 중" onClick={onReload}>
          사진 다시 불러오기
        </Button>
      </div>
    );
  }
  return (
    <img
      src={imageUrl}
      alt="기숙사 인증 사진"
      className="block max-h-[28rem] w-full rounded-xl bg-glass-soft object-contain"
      onError={() => setFailedUrl(imageUrl)}
    />
  );
}
