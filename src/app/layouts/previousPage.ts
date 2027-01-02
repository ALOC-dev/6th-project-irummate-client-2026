import { runtime } from '@shared/platform';

// 밀어서 뒤로 갈 때 뒤에 비치는 이전 화면(ADR 0032).
// 화면을 떠날 때 React가 떼어 낸 DOM을 버리지 않고 들고 있다가, 미는 동안만 뒤에 붙인다. 복사하거나 다시 그리지 않는다.
// 평소에는 문서에 없어서 그리기·레이어 비용이 없다.

interface KeptPage {
  nodes: ChildNode[];
  scrollY: number;
  scrollers: { element: Element; top: number; left: number }[];
}

export interface LeavingPage extends KeptPage {
  // 화면 틀까지 함께 떼어졌을 때(탭 → 쌓이는 화면) 쓸 노드. 하단 탭이 들어 있다.
  frame: ChildNode[];
}

const PAGE_ATTRIBUTE = 'data-swipe-page';
// 메모리에 두는 화면 수. 더 앞 화면은 배경만 보인다.
const MAX_KEPT = 3;
// 뒤로 갔는데 화면이 바뀌지 않으면(예상 밖) 덮어 둔 이전 화면을 치운다.
const HANDOFF_LIMIT_MS = 1000;

const kept = new Map<number, KeptPage>();
let view: { root: HTMLElement; index: number; page: KeptPage } | null = null;
let handoffTimer: ReturnType<typeof setTimeout> | null = null;

function currentPage(): Element | undefined {
  return [...document.querySelectorAll(`[${PAGE_ATTRIBUTE}]`)].find((element) => !view?.root.contains(element));
}

/** 화면이 바뀌기 직전(DOM이 아직 이전 화면일 때) 부른다. 떼어질 노드와 스크롤 자리를 적어 둔다. */
export function captureLeavingPage(): LeavingPage | null {
  if (runtime.platform() !== 'ios') return null;
  const page = currentPage();
  if (!page?.parentNode) return null;
  const scrollers = [...page.querySelectorAll('*')]
    .filter((element) => element.scrollTop > 0 || element.scrollLeft > 0)
    .map((element) => ({ element, top: element.scrollTop, left: element.scrollLeft }));
  return { nodes: [...page.childNodes], frame: [...page.parentNode.childNodes], scrollY: window.scrollY, scrollers };
}

/** 화면이 바뀐 직후 부른다. 앞으로 갔으면 떠난 화면을 기록 번호로 보관하고, 뒤로 갔으면 더는 쓸 수 없는 화면을 버린다. */
export function keepLeavingPage(from: number, to: number, leaving: LeavingPage | null): void {
  // 로그인·가입·관리자 화면으로 나가면 모두 버린다. 로그아웃한 사용자의 화면이 남지 않게 한다.
  if (!currentPage()) {
    kept.clear();
    return;
  }
  for (const index of kept.keys()) if (index >= Math.min(from, to)) kept.delete(index);
  if (to <= from || !leaving) return;
  const removed = (nodes: ChildNode[]) => nodes.filter((node) => !node.isConnected);
  const frame = removed(leaving.frame);
  const nodes = frame.length > 0 ? frame : removed(leaving.nodes);
  // 검색값만 바뀌었거나 같은 화면을 다시 쓴 경우다. 지금 화면의 DOM이라 뒤에 둘 수 없다.
  if (nodes.length === 0) return;
  kept.set(from, { nodes, scrollY: leaving.scrollY, scrollers: leaving.scrollers });
  for (const index of kept.keys()) {
    if (kept.size <= MAX_KEPT) break;
    kept.delete(index);
  }
}

/** 이전 화면을 뒤에 붙인다. 아직 보이지는 않는다(자리 계산만 미리 한다). 보관한 화면이 없으면 null. */
export function attachPreviousPage(index: number): HTMLElement | null {
  detachPreviousPage();
  const page = kept.get(index);
  if (!page) return null;
  const root = document.createElement('div');
  root.className = 'page-underlay page-moving';
  root.setAttribute('aria-hidden', 'true');
  root.inert = true;
  const scroller = document.createElement('div');
  scroller.className = 'page-underlay-scroller';
  scroller.append(...page.nodes);
  root.append(scroller);
  document.body.append(root);
  scroller.scrollTop = page.scrollY;
  for (const { element, top, left } of page.scrollers) {
    element.scrollTop = top;
    element.scrollLeft = left;
  }
  view = { root, index, page };
  return root;
}

export function detachPreviousPage(): void {
  if (handoffTimer !== null) clearTimeout(handoffTimer);
  handoffTimer = null;
  if (!view) return;
  view.root.remove();
  // 떼어 낸 노드는 page.nodes가 들고 있어 다시 밀 때 쓸 수 있다.
  for (const node of view.page.nodes) node.remove();
  view = null;
}

/** 다 밀었을 때 부른다. 실제 이전 화면이 그려질 때까지 들고 있던 화면을 맨 위에 덮어 둔다. */
export function beginHandoff(): void {
  if (!view) return;
  view.root.style.removeProperty('transform');
  view.root.style.removeProperty('transition');
  view.root.classList.add('page-underlay-cover');
  handoffTimer = setTimeout(detachPreviousPage, HANDOFF_LIMIT_MS);
}

/** 덮어 둔 동안이면 true. 들어오는 움직임(PageTransition)을 재생하지 않는다. */
export function isHandingOff(): boolean {
  return handoffTimer !== null;
}

/** 실제 이전 화면이 그려진 직후 부른다. 스크롤 자리를 맞추고, 한 번 그려진 뒤 덮개를 치운다. */
export function finishHandoff(): void {
  if (!isHandingOff() || !view) return;
  window.scrollTo(0, view.page.scrollY);
  const { root } = view;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (view?.root === root) detachPreviousPage();
  }));
}
