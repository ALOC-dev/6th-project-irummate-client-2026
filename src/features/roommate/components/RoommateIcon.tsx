// 룸메이트 화면 아이콘(v1.6: lucide 선 아이콘과 하트 관계 표시). 선 색은 글자색을 따른다.
export type RoommateIconName = 'chevron-left' | 'chevron-right' | 'check' | 'mail' | 'bell' | 'heart' | 'sparkles';

const PATHS: Record<RoommateIconName, string[]> = {
  'chevron-left': ['m15 18-6-6 6-6'],
  'chevron-right': ['m9 18 6-6-6-6'],
  check: ['M20 6 9 17l-5-5'],
  mail: ['M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'm22 7-10 6L2 7'],
  bell: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.94 1.94 0 0 0 3.4 0'],
  heart: [
    'M12 20.5C7 17.2 2.5 13.3 2.5 8.6 2.5 5.7 4.8 3.5 7.6 3.5c1.8 0 3.4.9 4.4 2.4 1-1.5 2.6-2.4 4.4-2.4 2.8 0 5.1 2.2 5.1 5.1 0 4.7-4.5 8.6-9.5 11.9Z',
  ],
  sparkles: [
    'M9.9 15.5A2 2 0 0 0 8.5 14.1l-6.1-1.6a.5.5 0 0 1 0-1l6.1-1.6a2 2 0 0 0 1.4-1.4l1.6-6.1a.5.5 0 0 1 1 0l1.6 6.1a2 2 0 0 0 1.4 1.4l6.1 1.6a.5.5 0 0 1 0 1l-6.1 1.6a2 2 0 0 0-1.4 1.4l-1.6 6.1a.5.5 0 0 1-1 0z',
  ],
};

export function RoommateIcon({ name, className }: { name: RoommateIconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

const HEART = PATHS.heart[0];

// v1.6 관계 표시: 하트와 화살표 방향으로 "내가 보냄"·"나에게 옴"을 나눈다(색만으로 구분하지 않음).
export function RelationMark({ kind, size = 24 }: { kind: 'sent' | 'received' | 'matched'; size?: number }) {
  const label = kind === 'sent' ? '내가 좋아함' : kind === 'received' ? '나를 좋아함' : '매칭됨';
  const base = 'flex items-center justify-center rounded-pill shadow-[0_0_0_2px_var(--color-white),var(--shadow-xs)]';
  if (kind === 'matched') {
    return (
      <span role="img" aria-label={label} style={{ width: size, height: size }} className={`${base} bg-coral-550 text-fg-on-brand`}>
        <RoommateIcon name="check" className="size-[62%] [stroke-width:3]" />
      </span>
    );
  }
  return (
    <span role="img" aria-label={label} style={{ width: size, height: size }} className={`${base} bg-[var(--color-white)] text-coral-550`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[90%]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        {kind === 'sent' ? (
          <>
            <path d={HEART} transform="translate(10.6 2.4) scale(.46)" fill="currentColor" strokeWidth="4.4" strokeLinejoin="round" />
            <path d="M5 19L11 13" />
            <path d="M7.2 13H11v3.8" />
          </>
        ) : (
          <>
            <path d={HEART} transform="translate(2.4 10.6) scale(.46)" strokeWidth="4.4" strokeLinejoin="round" />
            <path d="M19 5L13.8 10.2" />
            <path d="M17.6 10.2H13.8V6.4" />
          </>
        )}
      </svg>
    </span>
  );
}
