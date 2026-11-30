// MY 메뉴 아이콘(v1.6 MY-01: clipboard-pen·user-x·message-square-warning·bell). 선은 글자색을 따른다.
export type MyMenuIconName = 'survey' | 'blocked' | 'inquiry' | 'notification';

const PATHS: Record<MyMenuIconName, string[]> = {
  survey: [
    'M16 4h2a2 2 0 0 1 2 2v3.5',
    'M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5.5',
    'M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z',
    'M21.4 13.6a2 2 0 0 0-2.8-2.8L14 15.4V18h2.6z',
  ],
  blocked: [
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2',
    'M9 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
    'm17 8 5 5',
    'm22 8-5 5',
  ],
  inquiry: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z', 'M12 7v4', 'M12 14h.01'],
  notification: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.94 1.94 0 0 0 3.4 0'],
};

export function MyMenuIcon({ name }: { name: MyMenuIconName }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
