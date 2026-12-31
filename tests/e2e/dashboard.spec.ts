import { test, expect, type Page } from '@playwright/test';

const nav = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'ページ' }).getByRole('link', { name, exact: true }).click();

const subNav = (page: Page, name: string) =>
  page.getByRole('navigation', { name: /の表示切替$/ }).getByRole('link', { name, exact: true }).click();

test.describe('天気ダッシュボード', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/weather_logs_in_tokyo/');
  });

  test('ページタイトルが表示される', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toContainText('日本の天気ダッシュボード');
  });

  test('ページ切替のリンクがあり、初期状態は地図', async ({ page }) => {
    for (const name of ['地図', '日別', '月別', '統計']) {
      await expect(page.getByRole('link', { name, exact: true })).toBeVisible();
    }
    await expect(page.getByTestId('map-city-tokyo')).toBeVisible();
    await expect(page.getByTestId('daily-card')).toHaveCount(0);
  });

  test('日別ページではカレンダーと選んだ日の詳細が表示される', async ({ page }) => {
    await nav(page, '日別');
    const cards = page.getByTestId('daily-card');
    await expect(cards.first()).toBeVisible();
    await cards.first().click();
    await expect(cards.first()).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('day-detail')).toContainText('降水');
    await expect(page.getByTestId('monthly-card')).toHaveCount(0);
  });

  test('月別ページに気温サマリーと天気の内訳が含まれる', async ({ page }) => {
    await nav(page, '月別');
    const card = page.getByTestId('monthly-card');
    await expect(card).toContainText('平均気温');
    await expect(card).toContainText('最高気温');
    await expect(card).toContainText('最低気温');
    await expect(page.getByTestId('daily-card')).toHaveCount(0);
    await subNav(page, '天気の内訳');
    await expect(page.getByTestId('monthly-distribution')).toContainText('天気の内訳');
  });

  test('キーボードでタブを切り替えてもフォーカスが残る', async ({ page }) => {
    await nav(page, '統計');
    const link = page.getByRole('link', { name: '降水', exact: true });
    await link.focus();
    await page.keyboard.press('Enter');
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(link).toBeFocused();
  });

  test('戻るボタンで前のページに戻れる', async ({ page }) => {
    await nav(page, '日別');
    await nav(page, '統計');
    await expect(page.getByTestId('city-stats')).toBeVisible();
    await page.goBack();
    await expect(page.getByTestId('daily-card').first()).toBeVisible();
    await page.goBack();
    await expect(page.getByTestId('map-city-tokyo')).toBeVisible();
  });
});

/** 2015-01-01 〜 2026-08-31。2026年8月は31日あり6週にまたがる。年はページ分割される数にする */
function longHistory() {
  const records = [];
  const codes = [0, 2, 45, 61, 73, 95, 100];
  for (let t = Date.UTC(2015, 0, 1), i = 0; t <= Date.UTC(2026, 7, 31); t += 86_400_000, i++) {
    records.push({
      date: new Date(t).toISOString().slice(0, 10),
      weather_code: codes[i % codes.length],
      t_max: 35.5, t_min: -10.5, t_mean: -12.3, precipitation: 123.4,
    });
  }
  return records;
}

/** 文書と、すべての要素（内側のスクロール領域）がはみ出していないことを確認する */
async function expectNoScroll(page: Page, where: string) {
  await expect(page.getByRole('status')).toHaveCount(0);
  const overflowing = await page.evaluate(() => {
    const doc = document.documentElement;
    const found: string[] = [];
    if (doc.scrollHeight > doc.clientHeight) found.push(`document ${doc.scrollHeight}>${doc.clientHeight}`);
    if (doc.scrollWidth > doc.clientWidth) found.push(`document width ${doc.scrollWidth}>${doc.clientWidth}`);
    for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
      if (el instanceof SVGElement || el.closest('.visually-hidden, select')) continue;
      const { overflowX, overflowY } = getComputedStyle(el);
      const scrollable = [overflowX, overflowY].some((v) => v !== 'visible');
      // main などのスクロール可能な要素と、中身がはみ出して重なっている要素の両方を検出する
      if (el.clientHeight > 0 && el.scrollHeight > el.clientHeight + (scrollable ? 0 : 1)) {
        found.push(`${el.tagName}.${el.className} ${el.scrollHeight}>${el.clientHeight}`);
      }
      if (scrollable && el.scrollWidth > el.clientWidth) found.push(`${el.tagName}.${el.className} width`);
    }
    return found;
  });
  expect(overflowing, where).toEqual([]);
}

const viewports = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
];

test.describe('画面がスクロールしない', () => {
  for (const viewport of viewports) {
    test(`${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.route('**/data/history/*.json', (route) => route.fulfill({ json: longHistory() }));
      await page.setViewportSize(viewport);
      await page.goto('/weather_logs_in_tokyo/');

      await expect(page.getByText('最終更新')).toBeVisible();
      await expectNoScroll(page, '地図');

      await nav(page, '日別');
      await expect(page.getByTestId('daily-card')).toHaveCount(31);
      await expectNoScroll(page, '日別');

      await nav(page, '月別');
      for (const tab of ['概要', '気温推移', '天気の内訳']) {
        await subNav(page, tab);
        await expectNoScroll(page, `月別 ${tab}`);
      }

      await nav(page, '統計');
      for (const tab of ['気温', '降水', '数値表', '年平均', '日数', '記録', '天気']) {
        await subNav(page, tab);
        await expect(page.getByTestId('city-stats')).toBeVisible();
        await expectNoScroll(page, `統計 ${tab}`);
      }
    });
  }

  test('小さな横向き画面でも本文はスクロールして最後まで到達できる', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 320 });
    await page.goto('/weather_logs_in_tokyo/');
    await nav(page, '日別');
    await page.getByTestId('day-detail').scrollIntoViewIfNeeded();
    await expect(page.getByTestId('day-detail')).toBeInViewport({ ratio: 1 });
  });
});
