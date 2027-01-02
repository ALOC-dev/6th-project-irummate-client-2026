import { runtime } from '@shared/platform';

// 화면을 바꿀 때 잠깐 쓰는 이전 화면(ADR 0032). 밀어서 뒤로 갈 때는 뒤에 비치고, 탭을 옮길 때는 위에서 서서히 사라진다.
// 화면을 떠날 때 React가 떼어 낸 DOM을 버리지 않고 들고 있다가, 움직이는 동안만 붙인다. 복사하거나 다시 그리지 않는다.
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
let view: { root: HTMLElement; page: KeptPage } | null = null;
let handoffTimer: ReturnType<typeof setTimeout> | null = null;
// 지금 떠나는 화면. DOM이 바뀌는 동안(captureLeavingPage ~ keepLeavingPage)에만 있다.
let leavingPage: LeavingPage | null = null;
let fading: { root: HTMLElement; animation: Animation } | null = null;
// 탭마다 보던 스크롤 자리.
const tabScroll = new Map<string, number>();

function currentPage(): Element | undefined {
  return [...document.querySelectorAll(`[${PAGE_ATTRIBUTE}]`)].find((element) => !element.closest('.page-underlay'));
}

const removedFrom = (nodes: ChildNode[]) => nodes.filter((node) => !node.isConnected);

function removedNodes({ frame, nodes }: LeavingPage): ChildNode[] {
  const removedFrame = removedFrom(frame);
  return removedFrame.length > 0 ? removedFrame : removedFrom(nodes);
}

// 떼어 낸 화면을 창 크기의 상자에 담아 붙이고 스크롤 자리를 되살린다.
function mountPage(page: KeptPage, className: string): HTMLElement {
  const root = document.createElement('div');
  root.className = `page-underlay page-moving ${className}`;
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
  return root;
}

/** 화면이 바뀌기 직전(DOM이 아직 이전 화면일 때) 부른다. 떼어질 노드와 스크롤 자리를 적어 둔다. */
export function captureLeavingPage(pathname: string): void {
  leavingPage = null;
  const page = currentPage();
  if (!page?.parentNode) return;
  if (page.getAttribute(PAGE_ATTRIBUTE) === 'tab') tabScroll.set(pathname, window.scrollY);
  const scrollers = [...page.querySelectorAll('*')]
    .filter((element) => element.scrollTop > 0 || element.scrollLeft > 0)
    .map((element) => ({ element, top: element.scrollTop, left: element.scrollLeft }));
  leavingPage = { nodes: [...page.childNodes], frame: [...page.parentNode.childNodes], scrollY: window.scrollY, scrollers };
}

/** 화면이 바뀐 직후 부른다. 앞으로 갔으면 떠난 화면을 기록 번호로 보관하고, 뒤로 갔으면 더는 쓸 수 없는 화면을 버린다. */
export function keepLeavingPage(from: number, to: number): void {
  const leaving = leavingPage;
  leavingPage = null;
  // 로그인·가입·관리자 화면으로 나가면 모두 버린다. 로그아웃한 사용자의 화면이 남지 않게 한다.
  if (!currentPage()) {
    kept.clear();
    tabScroll.clear();
    return;
  }
  // 밀어서 뒤로가기는 iOS 앱에만 있다.
  if (runtime.platform() !== 'ios') return;
  for (const index of kept.keys()) if (index >= Math.min(from, to)) kept.delete(index);
  if (to <= from || !leaving) return;
  const nodes = removedNodes(leaving);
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
  const root = mountPage(page, '');
  view = { root, page };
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

function stopFade(): void {
  fading?.animation.cancel();
  fading?.root.remove();
  fading = null;
}

/**
 * 탭으로 옮긴 직후 부른다. 떠난 화면을 새 탭 위(하단 탭 아래)에 덮고 서서히 지운다.
 * 새 탭은 처음부터 제 모습으로 깔려 있어 배경만 보이는 순간이 없고, 투명도는 덮개 하나만 바뀐다.
 * 떠난 화면이 없으면(가입을 마치고 처음 들어온 경우 등) false.
 */
export function fadeOutLeavingPage(duration: number): boolean {
  stopFade();
  if (!leavingPage) return false;
  const nodes = removedNodes(leavingPage);
  if (nodes.length === 0) return false;
  const root = mountPage({ ...leavingPage, nodes }, 'page-underlay-fading');
  const animation = root.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing: 'ease-out', fill: 'forwards' });
  fading = { root, animation };
  animation.onfinish = () => {
    if (fading?.root === root) stopFade();
  };
  return true;
}

/** 탭에 들어올 때 보던 자리로 맞춘다. 처음 여는 탭은 맨 위다. */
export function restoreTabScroll(pathname: string): void {
  window.scrollTo(0, tabScroll.get(pathname) ?? 0);
}
