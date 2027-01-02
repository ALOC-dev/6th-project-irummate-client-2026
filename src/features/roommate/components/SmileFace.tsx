export type FaceMood = 'smile' | 'wink' | 'curious';

const STROKE = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round' } as const;

/**
 * 얼굴 바탕 없이 눈과 입만 있는 표정. 색은 글자색을 따른다(styles/smileFace.css).
 * smile은 웃으며 눈을 깜빡이고, wink는 한쪽 눈을 찡긋하고, curious는 입을 동그랗게 벌리며 갸웃한다.
 */
export function SmileFace({ mood = 'smile', className }: { mood?: FaceMood; className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 20" className={['face', `face-${mood}`, className].filter(Boolean).join(' ')}>
      <g className="face-eyes" fill="currentColor">
        <ellipse cx="7.2" cy="5.6" rx="1.9" ry="3" />
        <ellipse className="face-right-eye" cx="16.8" cy="5.6" rx="1.9" ry="3" />
      </g>
      {mood === 'wink' ? <path className="face-closed-eye" d="M13.9 6.8c.7-1.6 1.7-2.4 2.9-2.4s2.2.8 2.9 2.4" strokeWidth="2.1" {...STROKE} /> : null}
      {mood === 'curious' ? (
        <ellipse className="face-mouth" cx="12" cy="15" rx="2.7" ry="3.3" fill="currentColor" />
      ) : (
        <path className="face-mouth" d="M3.6 12.4c2 3.3 4.9 4.9 8.4 4.9s6.4-1.6 8.4-4.9" strokeWidth="2.3" {...STROKE} />
      )}
    </svg>
  );
}
