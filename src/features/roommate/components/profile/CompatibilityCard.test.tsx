import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CompatibilityCard } from './CompatibilityCard';

describe('CompatibilityCard', () => {
  it.each([
    [35, '궁금해요', 'curious'],
    [88, '잘 맞아요', 'smile'],
    [90, '찰떡궁합', 'wink'],
  ])('%i점이면 %s', (score, label, mood) => {
    const { container } = render(<CompatibilityCard score={score} />);
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(score));
    expect(container.querySelector(`.face-${mood}`)).not.toBeNull();
  });
});
