import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TextField } from './TextField';

describe('TextField', () => {
  it('레이블과 도움말을 입력 필드에 연결한다', () => {
    render(<TextField label="학번" helperText="10자리 숫자" />);

    const input = screen.getByLabelText('학번');
    const helper = screen.getByText('10자리 숫자');
    expect(input).toHaveAccessibleDescription('10자리 숫자');
    expect(helper).toHaveAttribute('id');
  });

  it('글자를 입력칸용 크기(16px)로 둔다: 더 작으면 iOS가 누를 때 화면을 확대한다', () => {
    render(<TextField label="학번" />);
    expect(screen.getByLabelText('학번')).toHaveClass('text-input');
  });

  it('오류 상태를 접근성 속성으로 전달한다', () => {
    render(<TextField label="학번" errorMessage="학번을 확인해 주세요" />);

    const input = screen.getByLabelText('학번');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('학번을 확인해 주세요');
  });

  it('오류 메시지가 없으면 외부 aria-invalid 값을 유지한다', () => {
    render(<TextField label="이름" aria-invalid="spelling" />);

    expect(screen.getByLabelText('이름')).toHaveAttribute('aria-invalid', 'spelling');
  });
});
