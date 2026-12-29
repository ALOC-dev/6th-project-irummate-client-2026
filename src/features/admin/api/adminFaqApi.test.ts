import { http } from 'msw';
import { describe, expect, it } from 'vitest';

import { errorOf, setupAdminApiTest } from '@test/adminApiTest';
import { MSW_ADMIN_FAQ_SEED_COUNT } from '@test/msw/fixtures/adminOperations';
import { ok } from '@test/msw/handlers/envelope';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';

import { addFaqs, changeFaqActive, listFaqs, seedFaqs, type AdminFaqInput } from './adminFaqApi';

const sent = setupAdminApiTest();

const newFaq: AdminFaqInput = {
  sourceKey: 'roommate.change',
  category: 'ROOMMATE',
  question: '룸메이트를 바꿀 수 있나요?',
  answer: '학기 중에는 생활관 행정실에 문의해 주세요.',
};

describe('listFaqs', () => {
  it('꺼진 FAQ까지 읽는다', async () => {
    const faqs = await listFaqs();
    expect(sent.lines).toEqual(['GET /api/admin/chatbot/faqs']);
    expect(faqs).toHaveLength(3);
    expect(faqs.find((item) => item.id === 3)).toMatchObject({ active: false, category: 'RULE' });
  });

  it('모르는 분류·ID 없는 줄은 버린다', async () => {
    server.use(
      http.get('*/api/admin/chatbot/faqs', () =>
        ok({ faqs: [{ id: 1, category: 'PAYMENT', active: true }, { id: 2, category: 'OTHER' }, { category: 'RULE' }] }),
      ),
    );
    expect((await listFaqs()).map((item) => item.id)).toEqual([1]);
  });
});

describe('addFaqs', () => {
  it('목록을 보내고 추가·건너뜀 수를 읽는다. 같은 키·같은 내용은 건너뛴다', async () => {
    expect(await addFaqs([newFaq])).toEqual({ added: 1, skipped: 0 });
    expect(sent.bodies).toEqual([{ faqs: [newFaq] }]);
    expect(await addFaqs([newFaq])).toEqual({ added: 0, skipped: 1 });
    expect((await listFaqs()).find((item) => item.sourceKey === newFaq.sourceKey)).toMatchObject({ active: true });
  });

  it('이미 있는 키에 다른 내용이면 409 UPDATE_CONFLICT', async () => {
    const changed = { ...newFaq, sourceKey: 'payment.fee-deadline' };
    expect(await errorOf(addFaqs([changed]))).toMatchObject({ status: 409, code: 'UPDATE_CONFLICT' });
  });

  it('0개나 51개는 보내지 않는다', async () => {
    await expect(addFaqs([])).rejects.toThrow('1~50개');
    await expect(addFaqs(Array.from({ length: 51 }, (_, i) => ({ ...newFaq, sourceKey: `k${i}` })))).rejects.toThrow('1~50개');
    expect(sent.lines).toEqual([]);
  });

  it('키 형식이 틀리면 400', async () => {
    expect(await errorOf(addFaqs([{ ...newFaq, sourceKey: 'Upper.Case' }]))).toMatchObject({ status: 400 });
  });
});

describe('seedFaqs', () => {
  it('FAQ가 있으면 0개, 없으면 기본 FAQ를 넣는다', async () => {
    expect(await seedFaqs()).toBe(0);
    server.use(http.post('*/api/admin/chatbot/faqs/seed', () => ok({ added: MSW_ADMIN_FAQ_SEED_COUNT })));
    expect(await seedFaqs()).toBe(MSW_ADMIN_FAQ_SEED_COUNT);
  });
});

describe('changeFaqActive', () => {
  it('켜기·끄기를 보내고, 없는 FAQ는 404 NOT_FOUND_FAQ', async () => {
    await changeFaqActive(3, true);
    expect(sent.lines).toEqual(['PATCH /api/admin/chatbot/faqs/3/active']);
    expect(sent.bodies).toEqual([{ active: true }]);
    expect((await listFaqs()).find((item) => item.id === 3)?.active).toBe(true);
    expect(await errorOf(changeFaqActive(99, false))).toMatchObject({ status: 404, code: 'NOT_FOUND_FAQ' });
  });

  it('관리자가 아니면 403', async () => {
    setSessionScenario({ session: 'certified' });
    expect(await errorOf(changeFaqActive(3, true))).toMatchObject({ status: 403, code: 'FORBIDDEN' });
  });
});
