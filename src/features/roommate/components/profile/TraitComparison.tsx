import { GlassCard } from '@shared/ui';

import { PROFILE_COPY } from '../../config/profileCopy';
import { answerLabel, SURVEY_FIELD_LABELS } from '../../config/surveyQuestions';
import type { ImportantMatch } from '../../model/compatibility';
import { RoommateIcon } from '../RoommateIcon';

// 상대가 고른 중요 항목마다 나 vs 상대(v1.6 생활 패턴 탭). 같으면 체크, 다르면 점선 원.
// 표로 마크업해 스크린리더가 행·열로 읽는다.
export function TraitComparison({ comparison, mateName }: { comparison: ImportantMatch; mateName: string }) {
  if (comparison.total === 0) {
    return (
      <GlassCard>
        <p className="m-0 text-body-sm text-fg-muted">{PROFILE_COPY.noImportant}</p>
      </GlassCard>
    );
  }
  return (
    <GlassCard padding="none" className="px-4 py-1.5">
      <table className="w-full border-collapse text-body-sm">
        <thead>
          <tr className="text-caption font-bold text-fg-subtle">
            <th scope="col" className="py-2.5 text-left font-bold">
              <span className="sr-only">항목</span>
            </th>
            <th scope="col" className="w-[72px] py-2.5 text-center font-bold">{PROFILE_COPY.me}</th>
            <th scope="col" className="w-[72px] py-2.5 text-center font-bold">{mateName}</th>
          </tr>
        </thead>
        <tbody>
          {comparison.items.map((item) => (
            <tr key={item.field} className="border-t border-border-subtle">
              <th scope="row" className="py-3 text-left font-semibold text-fg-strong">
                <span className="flex items-center gap-1.5">
                  {item.same ? (
                    <RoommateIcon name="check" className="size-4 text-success" />
                  ) : (
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 text-fg-subtle" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3">
                      <circle cx="12" cy="12" r="9" />
                    </svg>
                  )}
                  {SURVEY_FIELD_LABELS[item.field]}
                  <span className="sr-only">{item.same ? '같음' : '다름'}</span>
                </span>
              </th>
              <td className="py-3 text-center text-fg-body">{item.mine === null ? '-' : (answerLabel(item.field, item.mine) ?? '-')}</td>
              <td className={['py-3 text-center font-bold', item.same ? 'text-primary' : 'text-fg-body'].join(' ')}>
                {answerLabel(item.field, item.theirs) ?? '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </GlassCard>
  );
}
