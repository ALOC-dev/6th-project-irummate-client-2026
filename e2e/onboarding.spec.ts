import { expect, test } from '@playwright/test';

import { screenHeading } from '../src/test/screenHeading';

// 가입 완료 → 홈 (웹 빌드 + MSW). 카카오 로그인은 login.spec.ts에서 보고, 여기는 약관 단계부터 시작한다.
// 가짜 서버의 기록은 새로 고침하면 처음으로 돌아가므로, 처음 한 번만 주소로 열고 끝까지 화면 안에서 옮겨 간다.
test('약관 → 소개 → 기본 정보 → 기숙사 인증 → 닉네임 → 홈, 뒤로가기로 가입 화면에 돌아가지 않음', async ({ page }) => {
  // 화면 6개를 차례로 거치는 긴 흐름이라 전체를 함께 돌리면 기본 30초를 넘길 수 있다.
  test.slow();
  const heading = (screenId: string) => page.getByRole('heading', { name: screenHeading(screenId) });

  await page.goto('/?session=onboarding&stage=terms');

  await expect(heading('ON-02')).toBeVisible();
  await page.getByRole('checkbox', { name: /약관 전체 동의/ }).check();
  await page.getByRole('button', { name: '동의하고 계속하기' }).click();

  // 소개: 건너뛰기로 마지막 장에 가서 시작하기(문을 잠그는 움직임 뒤 이동).
  await expect(heading('ON-03')).toBeVisible();
  await page.getByRole('button', { name: '건너뛰기' }).click();
  await page.getByRole('button', { name: '시작하기' }).click();

  await expect(heading('ON-04')).toBeVisible();
  await page.getByLabel('실명').fill('김이룸');
  await page.getByLabel('나이').fill('21');
  // 선택지는 라디오 입력이 가려진 모양이라 글자를 누른다.
  await page.getByText('여', { exact: true }).click();
  await page.getByLabel('전화번호').fill('01012345678');
  // 전화번호 문자 인증: 문자 앱은 열리지 않는 환경이라 안내 카드의 인증 확인을 누른다(MSW는 문자가 도착한 것으로 본다).
  await page.getByRole('button', { name: '문자로 인증' }).click();
  const smsCard = page.getByRole('region', { name: '인증 문자 보내기' });
  await expect(smsCard.getByRole('button', { name: '문자 보내기' })).toBeVisible();
  await smsCard.getByRole('button', { name: '인증 확인' }).click();
  await expect(page.getByText('전화번호 인증을 마쳤습니다.')).toBeVisible();
  await page.getByLabel('학번').fill('2026920000');
  await page.getByLabel('학과').selectOption('컴퓨터과학부');
  await page.getByRole('button', { name: '다음' }).click();

  await expect(heading('ON-05')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: '확인했어요' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /앨범에서 선택/ }).click();
  // 저장소에 있는 작은 그림을 인증 사진 대신 올린다(WEBP는 허용 형식).
  await (await chooser).setFiles('public/brand/avatars/blue.webp');
  await expect(page.getByRole('img', { name: '업로드한 합격 화면' })).toBeVisible();
  await page.getByRole('button', { name: '인증 요청 보내기' }).click();
  const consent = page.getByRole('dialog', { name: '기숙사 인증 이미지 수집·이용 동의' });
  await consent.getByRole('checkbox', { name: /기숙사 인증 자료의 수집·이용/ }).click();
  await consent.getByRole('button', { name: '동의하고 계속하기' }).click();

  await expect(page.getByText('인증 요청을 보냈어요. 끝나면 알려드릴게요')).toBeVisible();

  await expect(heading('ON-06')).toBeVisible();
  await page.getByRole('textbox', { name: '닉네임' }).fill('새이름');
  await page.getByRole('button', { name: '다음' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '좋아요' }).click();
  await expect(page).toHaveURL(/\/home$/);

  await page.goBack();
  await expect(page).not.toHaveURL(/\/onboarding\//);
});

test('기숙사 인증을 건너뛰면 안내 → 닉네임 → 홈, 매칭은 인증 안내, 뒤로가기로 가입 화면에 돌아가지 않음', async ({ page }) => {
  await page.goto('/?session=onboarding&stage=certification');
  await page.getByRole('dialog').getByRole('button', { name: '확인했어요' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('button', { name: '건너뛰기' }).click();
  await expect(page.getByRole('dialog')).toContainText('매칭 탭에서 원할 때 인증할 수 있어요');
  await page.getByRole('dialog').getByRole('button', { name: '나중에 인증하기' }).click();
  await expect(page.getByRole('heading', { name: screenHeading('ON-06') })).toBeVisible();
  await page.getByRole('textbox', { name: '닉네임' }).fill('이룸');
  await page.getByRole('button', { name: '다음' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '좋아요' }).click();
  await expect(page).toHaveURL(/\/home$/);

  await page.getByRole('navigation').getByText('매칭', { exact: true }).click();
  await expect(page.getByRole('heading', { name: '기숙사 인증이 필요해요' })).toBeVisible();
  await page.getByRole('button', { name: '기숙사 인증하기' }).click();
  await expect(page.getByRole('heading', { name: screenHeading('ON-05') })).toBeVisible();
  await expect(page.getByRole('button', { name: '건너뛰기' })).toHaveCount(0);

  await page.goBack();
  await expect(page).toHaveURL(/\/match$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/home$/);
  await page.goBack();
  await expect(page).not.toHaveURL(/\/onboarding\//);
});

test('닉네임을 정하지 않고 멈춘 회원도 가입 화면에서 탈퇴할 수 있고, 뒤로가기로 시트가 닫힌다', async ({ page }) => {
  await page.goto('/?session=onboarding&stage=nickname');
  const sheet = page.getByRole('dialog', { name: '회원탈퇴를 신청할까요?' });

  await page.getByRole('button', { name: '회원탈퇴' }).click();
  await expect(sheet.getByRole('button', { name: '회원탈퇴' })).toBeInViewport({ ratio: 1 });
  await page.goBack();
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/\/onboarding\/nickname$/);

  await page.getByRole('button', { name: '회원탈퇴' }).click();
  await sheet.getByRole('button', { name: '회원탈퇴' }).click();
  await expect(page).toHaveURL(/\/login$/);
});
