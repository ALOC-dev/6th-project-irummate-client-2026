import { Icon } from '@shared/ui';

interface ConsentCheckProps {
  text: string;
  required: boolean;
  checked: boolean;
  disabled?: boolean;
  onToggle(): void;
}

// 동의서 아래의 동의 문장 체크. 처음에는 늘 꺼져 있고 사용자가 직접 켠다.
export function ConsentCheck({ text, required, checked, disabled = false, onToggle }: ConsentCheckProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
      className="flex w-full items-center gap-2.5 rounded-control px-1 py-1 text-left focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
    >
      <Icon
        name={checked ? 'check-circle' : 'circle'}
        className={['size-6 shrink-0 transition-colors', checked ? 'text-primary' : 'text-ink-300'].join(' ')}
      />
      <span className="text-body-sm font-semibold break-keep text-fg-strong">
        <span className={required ? 'text-primary-strong' : 'text-fg-subtle'}>{required ? '[필수]' : '[선택]'}</span> {text}
      </span>
    </button>
  );
}
