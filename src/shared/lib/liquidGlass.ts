// 유리 가장자리에서 뒤 화면이 휘어 보이게 하는 굴절. SVG 변위 필터를 backdrop-filter에 연결한다.
// 웹킷(iPhone·Safari)은 지원한다고 답하지만 아무것도 그리지 않고 흐림까지 사라지므로 크로미움에서만 켠다(WebKit 버그 245510).
const SVG_NS = 'http://www.w3.org/2000/svg';
const GLASS_INDEX = 1.5;

export interface LiquidGlassOptions {
  /** 모서리 반지름(px) */
  radius: number;
  /** 휘는 가장자리의 폭(px) */
  bezel?: number;
  /** 가장 많이 휘는 곳의 이동 거리(px) */
  strength?: number;
  /** 켜면 끝에서 급하게 꺾이지 않아 가장자리에 선이 생기지 않는다. */
  gentle?: boolean;
  /** 굴절 앞의 흐림(px) */
  blur?: number;
  /** 굴절 뒤의 색 보정 */
  tone?: string;
  /** 아래쪽이 화면 끝에 붙은 시트면 켠다. 아래 가장자리는 휘지 않는다. */
  openBottom?: boolean;
  /** 큰 창은 열림 움직임이 끝난 뒤에 붙여 움직임이 끊기지 않게 한다. */
  afterMotion?: boolean;
}

export function canRefract(): boolean {
  return /Chrome\//.test(navigator.userAgent)
    && !window.matchMedia?.('(prefers-reduced-transparency: reduce)').matches;
}

/** 가장자리에서 떨어진 정도(0~1)에 따른 휨(0~1). 볼록한 유리 모서리의 스넬 굴절이다. */
export function bendAt(ratio: number): number {
  if (ratio >= 1) return 0;
  const t = Math.max(0.02, ratio);
  const u = 1 - t;
  const incidence = Math.atan(u / Math.sqrt(1 - u * u));
  const refracted = Math.asin(Math.sin(incidence) / GLASS_INDEX);
  return Math.min(1, (Math.tan(incidence - refracted) / 0.9) * (1 - t * 0.2));
}

// 빨강은 가로, 초록은 세로 이동이다. 127.5가 제자리이고 가장자리일수록 안쪽을 당겨 온다.
function drawMap(width: number, visibleHeight: number, height: number, radius: number, bezel: number, gentle: boolean): string | null {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = visibleHeight;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const image = context.createImageData(width, visibleHeight);
  const { data } = image;
  for (let y = 0; y < visibleHeight; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const px = x + 0.5 - width / 2;
      const py = y + 0.5 - height / 2;
      const qx = Math.abs(px) - (width / 2 - radius);
      const qy = Math.abs(py) - (height / 2 - radius);
      let nx = 0;
      let ny = 0;
      let distance: number;
      if (qx > 0 && qy > 0) {
        const length = Math.hypot(qx, qy);
        distance = radius - length;
        nx = qx / length;
        ny = qy / length;
      } else if (qx > qy) {
        distance = radius - qx;
        nx = 1;
      } else {
        distance = radius - qy;
        ny = 1;
      }
      const ratio = Math.min(1, Math.max(0, distance / bezel));
      const bend = gentle ? (1 - ratio) ** 2 : bendAt(ratio);
      const index = (y * width + x) * 4;
      data[index] = 127.5 - Math.sign(px) * nx * bend * 127.5;
      data[index + 1] = 127.5 - Math.sign(py) * ny * bend * 127.5;
      data[index + 2] = 128;
      data[index + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

let nextId = 0;

/** 요소에 굴절을 붙이고 떼는 함수를 돌려준다. 크기가 바뀌면 다시 그린다. */
export function attachLiquidGlass(element: HTMLElement, { radius, bezel = 34, strength = 100, gentle = false, blur = 11, tone = 'saturate(190%) brightness(1.06)', openBottom = false, afterMotion = false }: LiquidGlassOptions): () => void {
  if (!canRefract()) return () => undefined;
  nextId += 1;
  const id = `liquid-glass-${nextId}`;
  const make = (name: string, attributes: Record<string, string>) => {
    const node = document.createElementNS(SVG_NS, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  };
  const svg = make('svg', { width: '0', height: '0', 'aria-hidden': 'true', style: 'position:absolute' });
  const filter = make('filter', { id, x: '0', y: '0', filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' });
  const map = make('feImage', { x: '0', y: '0', preserveAspectRatio: 'none', result: 'map' });
  const displace = make('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', xChannelSelector: 'R', yChannelSelector: 'G' });
  filter.append(map, displace);
  svg.append(filter);
  document.body.append(svg);

  let drawn = '';
  const draw = () => {
    const width = element.offsetWidth;
    const height = element.offsetHeight;
    const size = `${width}x${height}`;
    if (!width || !height || size === drawn) return;
    const href = drawMap(width, height, openBottom ? height + radius + bezel : height, radius, bezel, gentle);
    if (!href) return;
    drawn = size;
    for (const node of [filter, map]) {
      node.setAttribute('width', String(width));
      node.setAttribute('height', String(height));
    }
    map.setAttribute('href', href);
    // 작은 메뉴에서는 반대쪽 끝을 넘어 당겨 오지 않게 줄인다.
    displace.setAttribute('scale', String(Math.min(strength, Math.min(width, height) / 2) * 2));
    element.style.setProperty('backdrop-filter', `blur(${blur}px) url(#${id}) ${tone}`);
  };
  let alive = true;
  const observer = new ResizeObserver(draw);
  const start = () => {
    if (alive) observer.observe(element);
  };
  if (afterMotion) void Promise.allSettled(element.getAnimations().map((animation) => animation.finished)).then(start);
  else start();
  return () => {
    alive = false;
    observer.disconnect();
    element.style.removeProperty('backdrop-filter');
    svg.remove();
  };
}
