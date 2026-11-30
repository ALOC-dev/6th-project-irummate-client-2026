import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SchoolLogo } from '../SchoolLogo/SchoolLogo';

import { IntroScene } from './IntroScene';

describe('IntroScene', () => {
  it.each(['logo', 'match', 'chat', 'lock'] as const)('%s 장면은 꾸밈이라 숨긴다', (scene) => {
    const { container } = render(<IntroScene scene={scene} active />);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('로고에 이름을 주면 이미지로 읽힌다', () => {
    render(<SchoolLogo label="서울시립대학교" still />);
    expect(screen.getByRole('img', { name: '서울시립대학교' })).toBeInTheDocument();
  });
});
