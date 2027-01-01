import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { routePatterns, paths } from '@app/router/paths';
import { fail, ok } from '@test/msw/handlers/envelope';
import { getChatMockReadCursor, resetChatMock, setMswFaqConsent } from '@test/msw/handlers/chat';
import { mswUserId } from '@test/msw/fixtures/session';
import { server } from '@test/msw/server';
import { renderWithQuery } from '@test/renderWithQuery';

import { ChatRoomView } from './ChatRoomView';

// 서버 동의 기록 응답 흉내. 이룸봇 질문 전송 동의(FAQ_OPENAI_TRANSFER) 항목만 둔다.
function mockFaqConsentRecord(agreed: boolean) {
  setMswFaqConsent(agreed);
  server.use(http.get('*/api/privacy/consents/me', () => ok({
    consents: [{
      type: 'FAQ_OPENAI_TRANSFER',
      required: false,
      status: agreed ? 'AGREED' : 'NOT_DECIDED',
      documentVersion: agreed ? '1.0' : null,
      currentDocumentVersion: '1.0',
      updatedAt: null,
    }],
  })));
}

// 동의서와 체크는 페이지가 terms의 것을 넘긴다. 여기서는 같은 모양의 체크만 둔다.
const CONSENT = { name: '국외이전 동의' };
const botConsent = {
  title: CONSENT.name,
  render: (checked: boolean, onToggle: () => void) => (
    <label>
      <input type="checkbox" checked={checked} onChange={onToggle} />
      동의합니다
    </label>
  ),
};

async function checkAndSend(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('checkbox', { name: '동의합니다' }));
  await user.click(screen.getByRole('button', { name: '동의하고 보내기' }));
}

function renderRoom(roomId: string) {
  return renderWithQuery([
    { path: routePatterns.chatRoom, element: <ChatRoomView today={new Date(2026, 10, 18)} myUserId={mswUserId} botConsent={botConsent} /> },
    { path: paths.chats, element: <h1>채팅 목록</h1> },
  ], paths.chatRoom(roomId));
}

describe('ChatRoomView', () => {
  beforeEach(() => resetChatMock());

  it('방 정보와 서버 메시지를 오래된 것부터 보여준다', async () => {
    renderRoom('1');
    expect(await screen.findByRole('heading', { name: '지아' })).toBeInTheDocument();
    expect(screen.queryByText('매칭')).not.toBeInTheDocument();
    expect(screen.getByText('매칭 성사')).toBeInTheDocument();
    expect(screen.getByText('11월 18일 수요일')).toBeInTheDocument();
    const first = await screen.findByText('안녕하세요! 매칭돼서 반가워요');
    const last = screen.getByText('혹시 입사 전에 한 번 만나볼래요?');
    expect(first.compareDocumentPosition(last) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText('저도요! 생활 패턴이 많이 비슷하더라고요').parentElement).toHaveClass('justify-end');
  });

  it('가장 최근 메시지까지 읽었다고 서버에 알린다', async () => {
    renderRoom('1');
    await screen.findByText('혹시 입사 전에 한 번 만나볼래요?');
    await waitFor(() => expect(getChatMockReadCursor(1)).toBe(4));
  });

  it('단체방은 이름을 모르는 참여자 이름 줄에 방 이름을 쓰지 않는다', async () => {
    renderRoom('2');
    await screen.findByText('6시에 로비에서 봬요!');
    expect(screen.getAllByText('오늘 저녁 학식 같이 드실 분')).toHaveLength(1);
  });

  it('실시간 연결 영역 밖이면 메시지를 보내지 않고 준비 중이라고 알린다', async () => {
    const user = userEvent.setup();
    renderRoom('1');
    await screen.findByText('혹시 입사 전에 한 번 만나볼래요?');
    await user.type(screen.getByLabelText('메시지'), '내일 이야기해요');
    await user.click(screen.getByRole('button', { name: '메시지 보내기' }));
    expect(screen.getByRole('status')).toHaveTextContent('메시지 보내기는 준비 중이에요');
    expect(screen.queryByText('내일 이야기해요')).not.toBeInTheDocument();
  });

  it('이룸봇: 전송에 동의했으면 바로 서버 챗봇의 답을 보여준다', async () => {
    mockFaqConsentRecord(true);
    const user = userEvent.setup();
    renderRoom('bot');
    await user.type(screen.getByLabelText('메시지'), '신청 마감 언제예요?{Enter}');
    expect(await screen.findByText('신청 마감 언제예요?')).toBeInTheDocument();
    expect(await screen.findByText(/10월 6일 23:59까지예요. 매칭이/)).toBeInTheDocument();
    expect(screen.getByLabelText('메시지')).toHaveValue('');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('이룸봇: 동의가 없으면 질문을 보내지 않고 안내를 띄우고, 동의하고 보내면 답을 보여준다', async () => {
    mockFaqConsentRecord(false);
    const asked: string[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.url.endsWith('/api/chatbot/ask')) asked.push(request.method);
    });
    const user = userEvent.setup();
    renderRoom('bot');
    await user.type(screen.getByLabelText('메시지'), '신청 마감 언제예요?{Enter}');

    await screen.findByRole('dialog', CONSENT);
    expect(screen.getByRole('button', { name: '동의하고 보내기' })).toBeDisabled();
    expect(asked).toHaveLength(0);
    expect(screen.queryByText('신청 마감 언제예요?')).not.toBeInTheDocument();

    await checkAndSend(user);
    expect(await screen.findByText(/10월 6일 23:59까지예요. 매칭이/)).toBeInTheDocument();
    expect(screen.getByText('신청 마감 언제예요?')).toBeInTheDocument();
    expect(screen.getByLabelText('메시지')).toHaveValue('');

    // 한 번 동의하면 다음 질문은 묻지 않는다.
    await user.type(screen.getByLabelText('메시지'), '세탁기 고장났어요{Enter}');
    expect(await screen.findByText(/시설 문의는 생활관 행정실로/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('이룸봇: 취소하면 동의도 질문도 보내지 않고 쓴 질문은 입력창에 남긴다', async () => {
    mockFaqConsentRecord(false);
    const sent: string[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.method !== 'GET') sent.push(new URL(request.url).pathname);
    });
    const user = userEvent.setup();
    renderRoom('bot');
    await user.type(screen.getByLabelText('메시지'), '신청 마감 언제예요?{Enter}');
    await screen.findByRole('dialog', CONSENT);

    await user.click(screen.getByRole('button', { name: '취소' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent).toHaveLength(0);
    expect(screen.getByLabelText('메시지')).toHaveValue('신청 마감 언제예요?');
  });

  it('이룸봇: 동의를 저장하지 못하면 안내를 열어 둔 채 알린다', async () => {
    mockFaqConsentRecord(false);
    server.use(http.put('*/api/privacy/consents/FAQ_OPENAI_TRANSFER', () => fail(409, 'CONSENT_VERSION_CONFLICT', '현재 동의서를 다시 확인해 주세요.')));
    const user = userEvent.setup();
    renderRoom('bot');
    await user.type(screen.getByLabelText('메시지'), '안녕{Enter}');
    await screen.findByRole('dialog', CONSENT);

    await checkAndSend(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('안내 문구가 바뀌었어요. 앱을 업데이트한 뒤 다시 시도해 주세요');
    expect(screen.getByRole('dialog', CONSENT)).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  it.each([
    ['CONSENT_STATE_CHANGED', '동의 상태가 바뀌었어요. 내용을 확인한 뒤 다시 눌러 주세요'],
    ['CONSENT_VERSION_CONFLICT', '안내 문구가 바뀌었어요. 앱을 업데이트한 뒤 다시 시도해 주세요'],
  ])('이룸봇: 동의가 409 %s로 거절되면 까닭에 맞게 알리고 질문은 보내지 않는다', async (code, message) => {
    const user = userEvent.setup();
    let asked = 0;
    server.use(
      http.put('*/api/privacy/consents/FAQ_OPENAI_TRANSFER', () => fail(409, code, '충돌')),
      http.post('*/api/chatbot/ask', () => { asked += 1; return fail(500, 'INTERNAL_SERVER_ERROR', '부르면 안 됨'); }),
    );
    renderRoom('bot');
    await user.type(await screen.findByLabelText('메시지'), '통금이 언제야?');
    await user.click(screen.getByRole('button', { name: '메시지 보내기' }));
    await checkAndSend(user);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(asked).toBe(0);
  });

  it('이룸봇: 다른 곳에서 동의를 철회했으면(질문 API 403) 다시 안내를 띄운다', async () => {
    mockFaqConsentRecord(true);
    setMswFaqConsent(false);
    const user = userEvent.setup();
    renderRoom('bot');
    await user.type(screen.getByLabelText('메시지'), '안녕{Enter}');

    expect(await screen.findByRole('dialog', CONSENT)).toBeInTheDocument();
    expect(screen.queryByText('안녕')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '취소' }));
    expect(screen.getByLabelText('메시지')).toHaveValue('안녕');
  });

  it.each([
    ['답이 오면', () => ok({ answer: '기다린 답이에요' }), '기다린 답이에요'],
    ['실패하면', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류'), '답변을 받지 못했어요. 잠시 후 다시 물어봐 주세요.'],
  ])('이룸봇: 답을 기다리는 동안 표시를 보이고 %s 치운다', async (_case, respond, result) => {
    mockFaqConsentRecord(true);
    let release = () => {};
    const waiting = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.post('*/api/chatbot/ask', async () => {
      await waiting;
      return respond();
    }));
    const user = userEvent.setup();
    renderRoom('bot');
    expect(screen.queryByText('이룸봇이 답을 찾고 있어요')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('메시지'), '안녕{Enter}');
    expect(await screen.findByText('이룸봇이 답을 찾고 있어요')).toBeInTheDocument();
    release();
    expect(await screen.findByText(result)).toBeInTheDocument();
    expect(screen.queryByText('이룸봇이 답을 찾고 있어요')).not.toBeInTheDocument();
  });

  it('챗봇이 답하지 못하면 안내한다', async () => {
    mockFaqConsentRecord(true);
    server.use(http.post('*/api/chatbot/ask', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    const user = userEvent.setup();
    renderRoom('bot');
    await user.type(screen.getByLabelText('메시지'), '안녕{Enter}');
    expect(await screen.findByText('답변을 받지 못했어요. 잠시 후 다시 물어봐 주세요.')).toBeInTheDocument();
  });

  it('없는 채팅방은 안내하고 임의의 방을 열지 않는다', async () => {
    renderRoom('999');
    expect(await screen.findByRole('heading', { name: '채팅방을 찾을 수 없어요' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '채팅 목록으로' })).toBeInTheDocument();
  });
});
