import { expect, test, type Locator } from '@playwright/test';

async function sampleOpacity(locator: Locator, elapsed: number) {
  return locator.evaluate((element, time) => {
    for (const animation of element.getAnimations()) {
      animation.pause();
      animation.currentTime = time;
    }
    return Number(getComputedStyle(element).opacity);
  }, elapsed);
}

async function animationPeriods(locator: Locator) {
  return locator.evaluate((element) => element.getAnimations().map((animation) => animation.effect?.getTiming().duration));
}

test('夜间电台 8 秒循环、流星事件窗与 500ms 光标', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
  await page.goto('/');
  const lcd = page.locator('.pixel-deck__lcd-motion');
  const meteor = lcd.locator('.lcd-meteor');
  await expect(lcd.locator('.lcd-motion__day')).toHaveCSS('visibility', 'hidden');
  await expect(meteor).toHaveCSS('visibility', 'visible');
  expect(await animationPeriods(meteor)).toEqual([8000, 8000]);
  for (const [elapsed, opacity] of [[2100, 0], [2320, 1], [3100, 0], [10320, 1]]) {
    expect(await sampleOpacity(meteor, elapsed)).toBeCloseTo(opacity, 2);
  }
  const cursor = page.locator('.deck-terminal .pixel-cursor:visible');
  expect(await animationPeriods(cursor)).toEqual([1000]);
  for (const [elapsed, opacity] of [[0, 1], [499, 1], [500, 0], [1000, 1]]) {
    expect(await sampleOpacity(cursor, elapsed)).toBe(opacity);
  }
  const heart = page.locator('.home-support__art [data-layer="heart"]:visible');
  expect(await animationPeriods(heart)).toEqual([8000]);
});

test('减少动态效果时保留静态画面、停用循环动画', async ({ page }) => {
  await page.goto('/');
  for (const locator of [
    page.locator('.pixel-deck__lcd-motion .lcd-bird').first(),
    page.locator('.deck-terminal .pixel-cursor:visible'),
    page.locator('.home-support__art [data-layer="heart"]:visible'),
  ]) {
    await expect(locator).toBeVisible();
    expect(await animationPeriods(locator)).toEqual([]);
  }
  await expect(page.locator('.deck-terminal .pixel-cursor:visible')).toHaveCSS('opacity', '1');
});
