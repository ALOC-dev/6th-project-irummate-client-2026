// 웃는 얼굴. 얼굴 테두리 없이 눈과 입만 그린다. 색은 글자색을 따른다.
export function SmileFace({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" className={className}>
      <path d="M4.5 9.2c.9-2.1 3.6-2.1 4.5 0" />
      <path d="M15 9.2c.9-2.1 3.6-2.1 4.5 0" />
      <path d="M5.5 14.2c2.6 4.6 10.4 4.6 13 0" />
    </svg>
  );
}
