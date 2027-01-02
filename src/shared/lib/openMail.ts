// 머리글의 봉투가 제자리에서 열리고, 그대로 배경색으로 물들며 화면 끝까지 퍼져 채팅 목록이 되는 움직임.
// 누른 버튼이 있던 화면은 도중에 사라지므로, React 밖에서 body에 붙여 화면이 바뀐 뒤까지 이어 간다.
// 모두 transform·opacity만 움직인다(ADR 0032). 모양은 styles/mailOpen.css.

const SVG_NS = 'http://www.w3.org/2000/svg';
const UNITS = 256; // 아이콘 좌표계
const STAGE_PX = 40; // 열릴 때 살짝 커진 봉투의 크기
// 아이콘 좌표로 본 봉투 몸통. 배경색은 여기서부터 퍼진다.
const BODY = { x: 24, y: 48, width: 208, height: 160, radius: 16 };
// 둥근 모서리가 화면 밖으로 나가도록 더 크게 편다.
const SPREAD = { x: 64, y: 120 };

// iOS가 화면을 열 때처럼 빠르게 출발해 길게 미끄러지며 멈추는 곡선.
const IOS_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const GROW = { duration: 260, easing: IOS_EASE };
const FLAP_SHUT = { delay: 20, duration: 80, easing: 'cubic-bezier(0.5, 0, 1, 1)' };
const FLAP_OPEN = { delay: 100, duration: 120, easing: 'cubic-bezier(0, 0, 0.2, 1)' };
const TINT = { delay: 170, duration: 60, easing: 'ease-out' };
const EXPAND = { delay: 200, duration: 560, easing: IOS_EASE };
// 이 곡선은 절반쯤에서 이미 화면을 다 덮는다. 남은 꼬리를 기다리지 않고 다음 화면을 드러낸다.
const COVERED_MS = EXPAND.delay + EXPAND.duration * 0.55;
const REVEAL = { duration: 280, easing: 'ease-out' };
// 화면 파일을 늦게 받더라도 배경이 화면을 계속 막지 않는다.
const PAGE_WAIT_MS = 1500;

// 층마다 [클래스, 모양] 목록. 아래에서 위 순서로 쌓는다.
const LAYERS = {
  'flap-inside': [['', 'M24 56H232L133.4 149.9a8 8 0 0 1-10.8 0Z']],
  back: [['', 'M32 48H224a8 8 0 0 1 8 8V192a16 16 0 0 1-16 16H40a16 16 0 0 1-16-16V56a8 8 0 0 1 8-8Z']],
  pocket: [
    ['', 'M24 56 122.6 149.9a8 8 0 0 0 10.8 0L232 56V192a16 16 0 0 1-16 16H40a16 16 0 0 1-16-16Z'],
    ['mail-open-pocket-light', 'M40 74.2l82.6 75.7a8 8 0 0 0 10.8 0L216 74.2V192H40Z'],
  ],
  flap: [['', 'M32 48H224a8 8 0 0 1 5.4 13.9L133.4 149.9a8 8 0 0 1-10.8 0L26.6 61.9A8 8 0 0 1 32 48Z']],
} as const;

let opening = false;

/** 배경이 퍼지는 동안이면 true. 들어오는 움직임(PageTransition)을 재생하지 않는다. */
export function isMailOpening(): boolean {
  return opening;
}

function layer(name: keyof typeof LAYERS): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${UNITS} ${UNITS}`);
  svg.setAttribute('class', `mail-open-layer mail-open-${name}`);
  for (const [className, d] of LAYERS[name]) {
    const path = document.createElementNS(SVG_NS, 'path');
    if (className) path.setAttribute('class', className);
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

function reducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function pageLeft(holder: HTMLElement): Promise<void> {
  const limit = performance.now() + PAGE_WAIT_MS;
  return new Promise((resolve) => {
    const check = () => {
      if (!holder.isConnected || performance.now() > limit) requestAnimationFrame(() => resolve());
      else requestAnimationFrame(check);
    };
    check();
  });
}

/** 봉투를 열고 onOpen(화면 이동)을 부른다. 움직임 줄이기 설정이거나 움직일 수 없으면 바로 부른다. */
export function openMail(holder: HTMLElement | null, onOpen: () => void): void {
  if (opening) return;
  const icon = holder?.querySelector('svg');
  if (!holder || !icon || typeof holder.animate !== 'function' || reducedMotion()) {
    onOpen();
    return;
  }
  opening = true;
  void play(holder, icon, onOpen).finally(() => {
    opening = false;
  });
}

async function play(holder: HTMLElement, icon: SVGSVGElement, onOpen: () => void): Promise<void> {
  const from = icon.getBoundingClientRect();
  const { clientWidth: viewWidth } = document.documentElement;
  const unit = STAGE_PX / UNITS;
  const left = from.left + (from.width - STAGE_PX) / 2;
  const top = from.top + (from.height - STAGE_PX) / 2;

  const root = document.createElement('div');
  root.className = 'mail-open';
  root.setAttribute('aria-hidden', 'true');

  const stage = document.createElement('div');
  stage.className = 'mail-open-stage';
  Object.assign(stage.style, { left: `${left}px`, top: `${top}px`, width: `${STAGE_PX}px`, height: `${STAGE_PX}px` });
  const flapInside = layer('flap-inside');
  const flap = layer('flap');
  stage.append(flapInside, layer('back'), layer('pocket'), flap);

  const sheet = document.createElement('div');
  sheet.className = 'mail-open-sheet';
  const sheetWidth = viewWidth + SPREAD.x * 2;
  const sheetHeight = window.innerHeight + SPREAD.y * 2;
  Object.assign(sheet.style, {
    left: `${-SPREAD.x}px`,
    top: `${-SPREAD.y}px`,
    width: `${sheetWidth}px`,
    height: `${sheetHeight}px`,
  });
  const scaleX = (BODY.width * unit) / sheetWidth;
  const scaleY = (BODY.height * unit) / sheetHeight;
  const startX = left + BODY.x * unit + SPREAD.x;
  const startY = top + BODY.y * unit + SPREAD.y;
  // 줄였을 때 봉투 모서리와 같은 둥글기가 되게 한다.
  const radius = BODY.radius * unit;
  sheet.style.borderRadius = `${radius / scaleX}px / ${radius / scaleY}px`;

  root.append(stage, sheet);
  document.body.append(root);
  icon.style.visibility = 'hidden';

  try {
    const both = { fill: 'both' as const };
    stage.animate([{ transform: `scale(${from.width / STAGE_PX})` }, { transform: 'none' }], { ...GROW, ...both });
    flap.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], { ...FLAP_SHUT, ...both });
    flapInside.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(-1)' }], { ...FLAP_OPEN, ...both });
    sheet.animate([{ opacity: 0 }, { opacity: 1 }], { ...TINT, ...both });
    sheet.animate([
      { transform: `translate(${startX}px, ${startY}px) scale(${scaleX}, ${scaleY})` },
      { transform: 'none' },
    ], { ...EXPAND, ...both });
    await stage.animate([{ opacity: 1 }, { opacity: 1 }], { duration: COVERED_MS }).finished;

    // 보관해 두는 이전 화면(previousPage)에 숨긴 아이콘이 남지 않게, 덮인 지금 되돌린다.
    icon.style.removeProperty('visibility');
    stage.remove();
    // 여는 동안 뒤로 가기 등으로 화면을 이미 떠났으면 옮기지 않는다.
    if (holder.isConnected) {
      onOpen();
      await pageLeft(holder);
    }
    await sheet.animate([{ opacity: 1 }, { opacity: 0 }], { ...REVEAL, ...both }).finished;
  } finally {
    icon.style.removeProperty('visibility');
    root.remove();
  }
}
