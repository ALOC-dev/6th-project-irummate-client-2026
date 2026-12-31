import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ChoiceGroup } from './ChoiceGroup';

const GENDERS = [{ value: 'M', label: '남' }, { value: 'F', label: '여' }] as const;

function Controlled({ onChange }: { onChange: (v: 'M' | 'F') => void }) {
  const [value, setValue] = useState<'M' | 'F' | null>(null);
  return (
    <ChoiceGroup
      label="성별"
      options={GENDERS}
      value={value}
      onChange={(v) => { setValue(v); onChange(v); }}
    />
  );
}

describe('ChoiceGroup', () => {
  it('라디오 그룹으로 읽히고 누르면 값을 전달한다', async () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    expect(screen.getByRole('radiogroup', { name: '성별' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: '여' }));
    expect(onChange).toHaveBeenCalledWith('F');
    expect(screen.getByRole('radio', { name: '여' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: '남' })).toHaveAttribute('aria-checked', 'false');
  });

  it('방향키로 옮기며 고른다', async () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    await userEvent.tab();
    expect(screen.getByRole('radio', { name: '남' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: '여' })).toHaveFocus();
    expect(onChange).toHaveBeenLastCalledWith('F');
    await userEvent.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith('M');
  });

  it('오류 문구를 그룹 설명으로 연결한다', () => {
    render(<ChoiceGroup label="성별" options={GENDERS} value={null} onChange={() => {}} errorMessage="성별을 골라 주세요" />);
    const group = screen.getByRole('radiogroup', { name: '성별' });
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(group).toHaveAccessibleDescription('성별을 골라 주세요');
  });
});
