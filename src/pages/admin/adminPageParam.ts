// 관리자 목록의 쪽 번호 쿼리(?page=). 주소에는 1부터 센 번호를 두고, API에는 0부터 센 번호를 넘긴다.
// 숫자가 아니거나 1보다 작으면 첫 쪽이다.
export function pageFromSearch(searchParams: URLSearchParams): number {
  const value = Number(searchParams.get('page'));
  return Number.isInteger(value) && value >= 1 ? value - 1 : 0;
}

// 다른 쿼리(상태 탭 등)는 두고 쪽 번호만 바꾼다. 첫 쪽이면 page를 지운다.
export function searchWithPage(searchParams: URLSearchParams, page: number): string {
  const next = new URLSearchParams(searchParams);
  if (page <= 0) next.delete('page');
  else next.set('page', String(page + 1));
  const text = next.toString();
  return text ? `?${text}` : '';
}
