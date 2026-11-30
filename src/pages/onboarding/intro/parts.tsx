export const SPRING = 'transition-[transform,opacity] duration-[var(--duration-spring)] motion-reduce:transition-none';
export const cx = (...parts: Array<string | false | undefined>) => parts.filter(Boolean).join(' ');

export function Person({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <circle cx="12" cy="8" r="4.3" />
      <path d="M3.8 20.4c0-4.3 3.7-7.3 8.2-7.3s8.2 3 8.2 7.3c0 .7-.5 1.1-1.1 1.1H4.9c-.6 0-1.1-.4-1.1-1.1Z" />
    </svg>
  );
}

