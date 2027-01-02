// 웃는 얼굴. 얼굴 테두리 없이 눈과 입만 그린다. 색은 글자색을 따른다.
export function SmileFace({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 56 48" fill="none" stroke="currentColor" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M4 16.5C4 8 7 5 12 5s8 3 8 11.5" />
      <path d="M36 16.5C36 8 39 5 44 5s8 3 8 11.5" />
      <path d="M15.5 28c0 10 4.5 15.5 12.5 15.5S40.5 38 40.5 28" />
    </svg>
  );
}
