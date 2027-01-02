import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DormNotice } from '../model/types';
import { NoticeSection } from './NoticeSection';

// jsdom은 글자 폭을 재지 못해서, 제목 상자는 100px, '긴'으로 시작하는 제목은 300px로 넘친다고 꾸민다.
interface FakeAnimation {
  target: Element;
  iterations: number | undefined;
  onfinish: (() => void) | null;
  cancel: () => void;
}

let animations: FakeAnimation[] = [];

function defineGetter(name: 'clientWidth' | 'scrollWidth', get: (this: HTMLElement) => number) {
  Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get });
}

beforeEach(() => {
  animations = [];
  defineGetter('clientWidth', () => 100);
  defineGetter('scrollWidth', function scrollWidth() {
    return this.textContent?.startsWith('긴') ? 300 : 50;
  });
  HTMLElement.prototype.animate = function animate(_frames, options) {
    const animation: FakeAnimation = {
      target: this,
      iterations: typeof options === 'object' ? options.iterations : undefined,
      onfinish: null,
      cancel: vi.fn(),
    };
    animations.push(animation);
    return animation as unknown as Animation;
  };
});

afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth');
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollWidth');
  Reflect.deleteProperty(HTMLElement.prototype, 'animate');
});

const notice = (id: string, title: string): DormNotice => ({ id, title, postedAt: '11.29', url: `https://example.com/${id}` });

function renderSection(notices: DormNotice[]) {
  return render(<NoticeSection notices={notices} refreshing={false} onRefresh={() => {}} onOpen={() => {}} onShowAll={() => {}} />);
}

/** 지금 움직이는(취소되지 않은 마지막) 애니메이션의 제목 */
const playingTitle = () => {
  const last = animations.at(-1);
  return last?.target.textContent;
};

describe('NoticeSection 긴 제목 흐름', () => {
  it('넘치는 제목만 위에서부터 한 줄씩 한 바퀴 돌고 다음 줄로 넘긴다', () => {
    renderSection([notice('1', '긴 제목 하나'), notice('2', '짧은 제목'), notice('3', '긴 제목 셋')]);

    expect(animations.every((animation) => animation.iterations === 1)).toBe(true);
    expect(playingTitle()).toContain('긴 제목 하나');
    expect(playingTitle()).not.toContain('긴 제목 셋');

    act(() => animations.at(-1)?.onfinish?.());
    expect(playingTitle()).toContain('긴 제목 셋');

    act(() => animations.at(-1)?.onfinish?.());
    expect(playingTitle()).toContain('긴 제목 하나');
  });

  it('흐를 줄이 하나뿐이면 그 줄을 되풀이한다', () => {
    renderSection([notice('1', '짧은 제목'), notice('2', '긴 제목 하나')]);
    const before = animations.length;

    act(() => animations.at(-1)?.onfinish?.());

    expect(animations.length).toBeGreaterThan(before);
    expect(playingTitle()).toContain('긴 제목 하나');
  });

  it('화면에 보이는 줄만 차례로 흐른다', () => {
    let report: (entries: { target: Element; isIntersecting: boolean }[]) => void = () => {};
    const rows: Element[] = [];
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: typeof report) { report = callback; }
      observe(row: Element) { rows.push(row); }
      disconnect() {}
    });
    renderSection([notice('1', '긴 제목 하나'), notice('2', '긴 제목 둘'), notice('3', '긴 제목 셋')]);

    act(() => report(rows.map((target, index) => ({ target, isIntersecting: index > 0 }))));
    expect(playingTitle()).toContain('긴 제목 둘');
    act(() => report([{ target: rows[1]!, isIntersecting: false }]));
    expect(playingTitle()).toContain('긴 제목 셋');
    vi.unstubAllGlobals();
  });

  it('모두 한 줄에 들어가면 아무것도 움직이지 않는다', () => {
    renderSection([notice('1', '짧은 제목'), notice('2', '짧은 제목 둘')]);
    expect(animations).toHaveLength(0);
  });
});
