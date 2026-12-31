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

  it('기본 정보 수정 버튼은 없다. 사진 바꾸기 버튼은 onEditAvatar를 줄 때만 있다', () => {
    const { rerender } = render(<StudentIdCard basicInfo={basicInfo} nickname="이룸" profileImageUrl={null} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    rerender(<StudentIdCard basicInfo={basicInfo} nickname="이룸" profileImageUrl={null} onEditAvatar={() => {}} />);
    expect(screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(['프로필 사진 바꾸기']);
  });

  it.each([
    ['profile-avatar-12.png', '/brand/profile-avatars/profile-avatar-12.webp'],
    ['http://k.kakaocdn.net/dn/a/img.jpg', null],
    [null, null],
  ])('사진 %s → %s(null이면 기본 이루매)', (profileImageUrl, expected) => {
    const { container } = render(<StudentIdCard basicInfo={basicInfo} nickname="이룸" profileImageUrl={profileImageUrl} />);
    const src = container.querySelector('img')?.getAttribute('src');
    if (expected) expect(src).toBe(expected);
    else expect(src).toMatch(/^\/brand\/avatars\//);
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
