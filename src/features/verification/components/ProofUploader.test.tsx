import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { photoPicker } from '@shared/platform';

import { PICK_FAILED_MESSAGE, PROOF_FILE_MESSAGES } from '../model/proofFile';
import { ProofUploader } from './ProofUploader';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderUploader() {
  const onChange = vi.fn();
  render(<ProofUploader file={null} onChange={onChange} />);
  return { onChange, user: userEvent.setup() };
}

describe('ProofUploader', () => {
  it('사진 고르기가 실패하면 안내 문구를 보이고 사진을 바꾸지 않는다', async () => {
    vi.spyOn(photoPicker, 'pickOne').mockRejectedValue(new Error('선택한 사진을 읽지 못했습니다.'));
    const { onChange, user } = renderUploader();

    await user.click(screen.getByRole('button', { name: /앨범에서 선택/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent(PICK_FAILED_MESSAGE);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('취소하면 문구 없이 그대로 둔다', async () => {
    vi.spyOn(photoPicker, 'pickOne').mockResolvedValue(null);
    const { onChange, user } = renderUploader();

    await user.click(screen.getByRole('button', { name: /앨범에서 선택/ }));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('허용하는 사진을 고르면 넘기고, 허용하지 않는 사진은 문구로 거부한다', async () => {
    const pick = vi.spyOn(photoPicker, 'pickOne');
    const { onChange, user } = renderUploader();

    pick.mockResolvedValueOnce(new File(['x'], 'a.gif', { type: 'image/gif' }));
    await user.click(screen.getByRole('button', { name: /앨범에서 선택/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(PROOF_FILE_MESSAGES.format);
    expect(onChange).not.toHaveBeenCalled();

    const png = new File(['x'], 'room.png', { type: 'image/png' });
    pick.mockResolvedValueOnce(png);
    await user.click(screen.getByRole('button', { name: /앨범에서 선택/ }));
    expect(onChange).toHaveBeenCalledWith(png);
  });
});
