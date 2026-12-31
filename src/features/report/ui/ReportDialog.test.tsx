import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { ok } from '@test/msw/handlers/envelope';
import { server } from '@test/msw/server';

import { ReportDialog } from './ReportDialog';

function renderDialog(onClose: () => void) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <ReportDialog open target={target} onClose={onClose} />
    </QueryClientProvider>,
  );
}

const target = { userId: 'u-author-1', sourceType: 'RECRUITMENT', sourceId: '1', preview: '오늘 저녁 학식 같이 드실 분' } as const;

describe('ReportDialog', () => {
  it('보내는 중에 닫고, 닫힘이 반영되기 전에 응답이 와도 onClose는 한 번만 부른다', async () => {
    let respond = () => {};
    server.use(http.post('*/api/users/:userId/reports', async () => {
      await new Promise<void>((resolve) => { respond = resolve; });
      await delay(0);
      return ok(null, 201);
    }));
    // 실제 화면에서 onClose는 뒤로가기라 open이 늦게 바뀐다. 여기서는 open을 그대로 두어 그 틈을 재현한다.
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderDialog(onClose);

    await user.type(screen.getByLabelText('신고 사유'), '허위');
    await user.click(screen.getByRole('button', { name: '신고하기' }));
    await user.click(screen.getByRole('button', { name: '확인창 닫기' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    respond();
    expect(await screen.findByText('신고가 접수됐어요')).toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('응답으로 닫히는 중에 바깥을 눌러도 onClose는 한 번만 부른다', async () => {
    server.use(http.post('*/api/users/:userId/reports', () => ok(null, 201)));
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderDialog(onClose);

    await user.type(screen.getByLabelText('신고 사유'), '허위');
    await user.click(screen.getByRole('button', { name: '신고하기' }));
    expect(await screen.findByText('신고가 접수됐어요')).toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: '확인창 닫기' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
