import { useId } from 'react';

import { GlassCard } from '@shared/ui';

import { formatCount, type MonitoringMetric } from '../model/adminMonitoringDisplay';

export interface MonitoringMetricGridProps {
  title: string;
  metrics: readonly MonitoringMetric[];
}

// AD-05 수치 카드 묶음. 카드마다 이름과 값만 둔다(기간 비교 값은 서버에 없음).
// 이름·값 짝이라 dl로 그려, 화면 읽기 프로그램이 "보낸 하트 128"처럼 읽는다.
export function MonitoringMetricGrid({ title, metrics }: MonitoringMetricGridProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="mb-2 px-1 text-body-sm font-bold text-fg-strong">
        {title}
      </h2>
      <dl className="m-0 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        {metrics.map((metric) => (
          <GlassCard key={metric.label} className="flex flex-col gap-1">
            <dt className="text-caption text-fg-muted">{metric.label}</dt>
            <dd className="m-0 text-title-2 font-semibold text-fg-strong tabular-nums">{formatCount(metric.value)}</dd>
          </GlassCard>
        ))}
      </dl>
    </section>
  );
}
