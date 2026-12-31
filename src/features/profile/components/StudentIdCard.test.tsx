import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { BasicInfoForm } from '../model/basicInfoSchema';
import { StudentIdCard } from './StudentIdCard';

const basicInfo: BasicInfoForm = {
  realName: '김이룸',
  age: '21',
  gender: 'FEMALE',
  phoneNumber: '010-1234-5678',
  studentId: '2026920000',
  department: '컴퓨터과학부',
};

describe('StudentIdCard', () => {
  it('실명과 학과·OO학번을 보이고, 전화번호·나이는 보이지 않는다', () => {
    render(<StudentIdCard basicInfo={basicInfo} nickname="이룸" profileImageUrl={null} />);
    const card = screen.getByRole('region', { name: '학생증 프로필' });

    expect(within(card).getByText('김이룸')).toBeInTheDocument();
    expect(within(card).getByText('컴퓨터과학부')).toBeInTheDocument();
    expect(within(card).getByText('26학번')).toBeInTheDocument();
    expect(within(card).queryByText('010-1234-5678')).not.toBeInTheDocument();
    expect(within(card).queryByText('21')).not.toBeInTheDocument();
  });

  it('수정 버튼이 없다(조회만)', () => {
    render(<StudentIdCard basicInfo={basicInfo} nickname="이룸" profileImageUrl={null} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('학과가 비어 있어도 학번은 학번 자리(흐린 글자)에 보인다', () => {
    render(<StudentIdCard basicInfo={{ ...basicInfo, department: '' }} nickname="이룸" profileImageUrl={null} />);
    expect(screen.getByText('26학번')).toHaveClass('text-fg-on-brand/65');
  });

  it('기본 정보가 없으면 닉네임을 보인다', () => {
    render(<StudentIdCard basicInfo={null} nickname="이룸" profileImageUrl={null} />);
    expect(screen.getByText('이룸')).toBeInTheDocument();
  });
});
