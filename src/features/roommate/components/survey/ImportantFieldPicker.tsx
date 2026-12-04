import { FilterChip } from '@shared/ui';

import { SURVEY_COPY } from '../../config/surveyCopy';
import { SURVEY_FIELD_LABELS } from '../../config/surveyQuestions';
import { SURVEY_ANSWER_FIELDS, type SurveyAnswerField } from '../../model/matchCard';

interface ImportantFieldPickerProps {
  label: string;
  selected: readonly SurveyAnswerField[];
  max: number;
  onToggle(field: SurveyAnswerField): void;
}

// 중요 항목 고르기(1~max개). 다 고르면 나머지는 끈다(고른 것은 눌러서 뺄 수 있다).
export function ImportantFieldPicker({ label, selected, max, onToggle }: ImportantFieldPickerProps) {
  const full = selected.length >= max;
  return (
    <div role="group" aria-label={label}>
      <p className="m-0 mb-3 text-body-sm text-fg-muted">
        {SURVEY_COPY.importantHint(max)} <span className="tabular-nums text-fg-brand">({selected.length}/{max})</span>
      </p>
      <div className="flex flex-wrap gap-2">
        {SURVEY_ANSWER_FIELDS.map((field) => {
          const on = selected.includes(field);
          return (
            <FilterChip key={field} selected={on} disabled={full && !on} onClick={() => onToggle(field)}>
              {SURVEY_FIELD_LABELS[field]}
            </FilterChip>
          );
        })}
      </div>
    </div>
  );
}
