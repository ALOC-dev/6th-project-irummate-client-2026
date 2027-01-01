import { expect, test } from '@playwright/test';

// 동의서가 길어도 거부(취소) 버튼이 화면 안에 있어야 한다.
test('이룸봇 첫 질문 → 국외이전 동의서, 체크 전에는 보낼 수 없고 취소하면 질문이 남는다', async ({ page }) => {
  await page.goto('/chats/bot?session=certified');
  const input = page.getByLabel('메시지', { exact: true });
  await input.fill('통금이 언제야?');
  await page.getByRole('button', { name: '메시지 보내기' }).click();

  const sheet = page.getByRole('dialog', { name: 'AI FAQ 질문 개인정보 국외이전 동의' });
  await expect(sheet.getByRole('button', { name: '동의하고 보내기' })).toBeDisabled();
  await expect(sheet.getByRole('button', { name: '취소' })).toBeInViewport({ ratio: 1 });
  await sheet.getByRole('button', { name: '취소' }).click();

  await expect(sheet).toBeHidden();
  await expect(input).toHaveValue('통금이 언제야?');
});
