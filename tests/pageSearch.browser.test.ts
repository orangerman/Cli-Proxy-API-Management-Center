import { expect, test } from 'bun:test';

const origin = process.env.SYSTEM_TEST_ORIGIN;
const playwright = process.env.SYSTEM_TEST_PLAYWRIGHT;

test.skipIf(!origin || !playwright)(
  'page search restores focus and Enter navigates without activating the trigger twice',
  async () => {
    const { chromium } = await import(playwright!);
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
      const page = await browser.newPage({ locale: 'en-US', reducedMotion: 'reduce' });
      await page.route('**/v8/management/**', (route: { fulfill(o: object): Promise<void> }) =>
        route.fulfill({ json: {} })
      );
      await page.goto(`${origin}/#/system`);
      await page.locator('input[type=password]').fill('fixture-only');
      await page.getByRole('button', { name: 'Login', exact: true }).click();
      const trigger = page.getByRole('button', { name: 'Search pages' });
      const search = page.getByRole('combobox', { name: 'Search pages' });
      await trigger.click();
      await search.press('Escape');
      expect(await trigger.evaluate((el: HTMLElement) => el === document.activeElement)).toBe(true);
      await page.keyboard.press('Control+k');
      await search.fill('/oauth');
      await search.press('Enter');
      await page.waitForURL('**/#/oauth');
      expect(await page.getByRole('dialog').count()).toBe(0);
    } finally {
      await browser.close();
    }
  },
  20000
);
