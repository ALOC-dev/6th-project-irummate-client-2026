import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SchoolLogo } from '@shared/ui';

import { IntroScene } from './IntroScene';

describe('IntroScene', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it.each(['logo', 'match', 'chat', 'mate', 'lock'] as const)('%s 장면은 꾸밈이라 숨긴다', (scene) => {
    const { container } = render(<IntroScene scene={scene} active />);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('움직임 줄이기면 매칭 장은 매칭이 끝난 모습으로 멈춘다', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    render(<IntroScene scene="match" active />);
    expect(screen.getByText('매칭되었어요')).toBeInTheDocument();
    expect(screen.getAllByText('88%')).not.toHaveLength(0);
  });

  it('움직임 줄이기면 매이트 장은 참여를 마친 모습으로 멈춘다', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    render(<IntroScene scene="mate" active />);
    expect(screen.getByText('참여 중')).toBeInTheDocument();
    expect(screen.getByText('참여했어요! 단체 채팅방이 열렸어요')).toBeInTheDocument();
  });

  it('로고에 이름을 주면 이미지로 읽힌다', () => {
    render(<SchoolLogo label="서울시립대학교" still />);
    expect(screen.getByRole('img', { name: '서울시립대학교' })).toBeInTheDocument();
  });
});
