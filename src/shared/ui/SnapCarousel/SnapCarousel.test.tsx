import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SnapCarousel } from './SnapCarousel';

const WIDTH = 300;

function layoutSlides(region: HTMLElement) {
  Array.from(region.children).forEach((slide, i) => {
    Object.defineProperty(slide, 'offsetLeft', { configurable: true, value: i * WIDTH });
  });
}

function renderCarousel(index: number, onIndexChange = vi.fn()) {
  const ui = (i: number) => (
    <SnapCarousel label="서비스 소개" index={i} onIndexChange={onIndexChange}>
      <p>하나</p>
      <p>둘</p>
      <p>셋</p>
    </SnapCarousel>
  );
  const view = render(ui(index));
  const region = screen.getByRole('region', { name: '서비스 소개' });
  layoutSlides(region);
  region.scrollTo = vi.fn(({ left }: ScrollToOptions) => { region.scrollLeft = left ?? 0; }) as typeof region.scrollTo;
  return { region, onIndexChange, rerender: (i: number) => view.rerender(ui(i)) };
}

describe('SnapCarousel', () => {
  it('장마다 위치를 알린다', () => {
    renderCarousel(0);
    expect(screen.getAllByRole('group').map((g) => g.getAttribute('aria-label')))
      .toEqual(['3장 중 1번째', '3장 중 2번째', '3장 중 3번째']);
  });

  it('스와이프로 장이 바뀌면 onIndexChange를 부른다', () => {
    const { region, onIndexChange } = renderCarousel(0);
    region.scrollLeft = WIDTH * 2 - 20;
    fireEvent.scroll(region);
    expect(onIndexChange).toHaveBeenCalledWith(2);
  });

  it('index를 바꾸면 그 장으로 넘기고 지나가는 장은 알리지 않는다', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { region, onIndexChange, rerender } = renderCarousel(0);
    rerender(2);
    expect(region.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ left: WIDTH * 2 }));
    region.scrollLeft = WIDTH;
    fireEvent.scroll(region);
    region.scrollLeft = WIDTH * 2;
    fireEvent.scroll(region);
    expect(onIndexChange).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('바깥 제어로 넘길 때 부드럽게 미끄러져 도착한다', async () => {
    const { region, rerender } = renderCarousel(0);
    rerender(1);
    expect(region.style.scrollSnapType).toBe('none');
    await vi.waitFor(() => expect(region.scrollLeft).toBe(WIDTH), { timeout: 2000 });
    expect(region.style.scrollSnapType).toBe('');
  });
});
