import { afterEach, describe, expect, it, vi } from 'vitest';

import { attachLiquidGlass, bendAt } from './liquidGlass';

afterEach(() => vi.restoreAllMocks());

describe('liquidGlass', () => {
  it('가장자리일수록 많이 휘고 안쪽은 휘지 않는다', () => {
    expect(bendAt(0)).toBeGreaterThan(bendAt(0.3));
    expect(bendAt(0.3)).toBeGreaterThan(bendAt(0.8));
    expect(bendAt(1)).toBe(0);
  });

  it('웹킷에서는 CSS의 흐림을 건드리지 않는다', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/26.0 Safari/604.1');
    const element = document.createElement('div');
    attachLiquidGlass(element, { radius: 28 })();
    expect(element.style.length).toBe(0);
    expect(document.querySelector('filter')).toBeNull();
  });
});
