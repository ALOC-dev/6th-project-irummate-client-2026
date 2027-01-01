import { expect, test, type Page } from '@playwright/test';

import { paths } from '../src/app/router/paths';
import { mswAccessToken } from '../src/test/msw/fixtures/session';

// 매칭 결과 → 채팅방 → 최종 확정 (웹 빌드 + MSW).
// 가짜 서버의 기록은 새로 고침하면 처음으로 돌아가므로, 처음 한 번만 주소로 열고 끝까지 화면 안에서 옮겨 간다.

async function openMatchTab(page: Page) {
  await page.goto(`${paths.match}?session=certified`);
  await expect(page.getByRole('heading', { name: /^MC-01 / })).toBeAttached();
}

// 화면에 가는 버튼이 없는 곳으로 새로 고침 없이 옮겨 간다(라우터가 popstate를 듣는다).
async function moveTo(page: Page, path: string) {
  await page.evaluate((to) => {
    window.history.pushState(null, '', to);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}

// 목록에서 궁합 점수로 상대 줄을 고른다(카드 이름은 모두 같은 임시 문구다).
function mateRow(page: Page, score: string) {
  return page.locator('#all-recommendations-title').locator('..').getByRole('button', { name: new RegExp(score) });
}

test('좋아요를 보낸 상대: 매칭 탭 → 프로필 → 뒤로가기 → 매칭 탭', async ({ page }) => {
  await openMatchTab(page);
  await mateRow(page, '79%').click();
  await expect(page).toHaveURL(new RegExp(`${paths.mateProfile('mate-prev-4')}$`));
  await expect(page.getByRole('button', { name: '좋아요 보냄' })).toBeDisabled();

  await page.goBack();
  await expect(page.getByRole('heading', { name: /^MC-01 / })).toBeAttached();
});

test('좋아요를 받은 상대에게 좋아요 → 매칭 결과 → 돌아가기 → 매칭 탭', async ({ page }) => {
  await openMatchTab(page);
  await moveTo(page, paths.mateProfile('mate-today-2'));
  await page.getByRole('button', { name: '좋아요 보내고 매칭하기' }).click();

  await expect(page).toHaveURL(new RegExp(`${paths.matchResult('mate-today-2')}$`));
  await expect(page.getByRole('heading', { name: /매칭되었어요/ })).toBeVisible();

  await page.getByRole('button', { name: '돌아가기' }).click();
  await expect(page.getByRole('heading', { name: /^MC-01 / })).toBeAttached();
});

test('매칭 결과의 채팅 시작 → 그 상대의 채팅방 → 확정하기 → 상대도 확정 → 연락처 보기', async ({ page }) => {
  await openMatchTab(page);

  // 가짜 채팅 서버에 방이 있는 매칭 상대(mate-prev-1). 새로 매칭한 상대는 가짜 채팅 서버가 방을 만들지 않는다.
  await moveTo(page, paths.matchResult('mate-prev-1'));
  await page.getByRole('button', { name: '채팅 시작' }).click();
  await expect(page).toHaveURL(new RegExp(`${paths.chatRoom('1')}$`));

  const panel = page.getByRole('region', { name: '룸메이트 확정' });
  await panel.getByRole('button', { name: '확정하기' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '확정하기' }).click();
  await expect(panel).toContainText('상대의 확정을 기다리고 있어요');

  // 상대의 확정: 가짜 서버는 대기 중인 카드의 두 번째 확정을 상대의 확정으로 본다.
  const status = await page.evaluate(async (token) => {
    const response = await fetch('/api/matching/requests/confirm', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ receiverId: 'mate-prev-1' }),
    });
    return response.status;
  }, mswAccessToken);
  expect(status).toBe(200);

  // 뒤로가기로 매칭 결과에 돌아갔다가 다시 채팅방에 들어오면 방 정보를 새로 읽는다.
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${paths.matchResult('mate-prev-1')}$`));
  await page.getByRole('button', { name: '채팅 시작' }).click();

  await panel.getByRole('button', { name: '연락처 보기' }).click();
  // 확정만으로는 연락처가 보이지 않는다. 내가 동의하면(가짜 서버의 상대는 이미 동의) 보인다.
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('checkbox', { name: /내 실명과 휴대전화번호를 제공/ }).click();
  await sheet.getByRole('button', { name: '동의하고 연락처 교환하기' }).click();
  await expect(sheet).toContainText('010-0000-0000');

  // 철회하면 연락처가 바로 사라지고 동의 전 상태로 돌아간다.
  await sheet.getByRole('button', { name: '연락처 제공 동의 철회' }).click();
  await expect(sheet).not.toContainText('010-0000-0000');
  await expect(sheet.getByRole('button', { name: '동의하고 연락처 교환하기' })).toBeVisible();
});
