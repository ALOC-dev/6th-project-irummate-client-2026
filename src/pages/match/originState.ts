// 프로필·결과 화면이 "앞에 앱 안 화면이 있는지"를 주소 기록의 state로 들고 다닌다.
// React Router 내부 값(history.state.idx)에 기대지 않는다(설문 화면과 같은 방식).
export interface OriginState {
  hasOrigin: boolean;
}

// state에 값이 있으면 그것을, 없으면(주소로 바로 연 첫 기록은 key가 'default') 기록의 key로 판단한다.
export function readHasOrigin(state: unknown, locationKey: string): boolean {
  const value = (state ?? {}) as Partial<OriginState>;
  return typeof value.hasOrigin === 'boolean' ? value.hasOrigin : locationKey !== 'default';
}
