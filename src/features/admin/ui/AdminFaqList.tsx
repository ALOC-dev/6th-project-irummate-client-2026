import { useId, type ReactNode } from 'react';

import { GlassCard, Switch } from '@shared/ui';

import type { AdminFaq } from '../api/adminFaqApi';
import { ADMIN_FAQ_CATEGORY_LABELS, groupFaqsByCategory } from '../model/adminFaqDisplay';

export interface AdminFaqListProps {
  faqs: readonly AdminFaq[];
  // 켜기·끄기를 서버에 보내는 중인 FAQ. 그동안 그 스위치를 막는다.
  pendingId: number | null;
  onActiveChange(faq: AdminFaq, active: boolean): void;
}

// AD-09 FAQ 목록. 분류별로 묶고, 줄마다 켜기·끄기 스위치를 둔다. 꺼진 FAQ는 이룸봇이 답에 쓰지 않는다.
// 질문·답변은 관리자가 넣은 글이라 줄바꿈만 살려 글자로 보여 준다(AGENTS.md XSS 규칙).
export function AdminFaqList({ faqs, pendingId, onActiveChange }: AdminFaqListProps) {
  return (
    <div className="flex flex-col gap-4">
      {groupFaqsByCategory(faqs).map((group) => (
        <FaqGroup key={group.category} title={ADMIN_FAQ_CATEGORY_LABELS[group.category]}>
          {group.faqs.map((faq) => (
            <li key={faq.id} className="flex items-start gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className={['m-0 text-body font-semibold', faq.active ? 'text-fg-strong' : 'text-fg-muted'].join(' ')}>
                  {faq.question}
                </p>
                <p className="m-0 mt-1 line-clamp-3 whitespace-pre-wrap break-all text-body-sm text-fg-muted">{faq.answer}</p>
                <p className="m-0 mt-1 text-caption text-fg-subtle">
                  {faq.active ? '켜짐' : '꺼짐'}
                  {faq.sourceKey ? ` · ${faq.sourceKey}` : ''}
                </p>
              </div>
              <Switch
                label={`${faq.question} 켜기`}
                checked={faq.active}
                disabled={pendingId === faq.id}
                onCheckedChange={(next) => onActiveChange(faq, next)}
              />
            </li>
          ))}
        </FaqGroup>
      ))}
    </div>
  );
}

function FaqGroup({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="mb-2 px-1 text-caption font-semibold text-fg-muted">
        {title}
      </h2>
      <GlassCard padding="none" className="px-4">
        <ul className="m-0 list-none divide-y divide-border-subtle p-0">{children}</ul>
      </GlassCard>
    </section>
  );
}
