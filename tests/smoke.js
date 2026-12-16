import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const targets = process.argv.slice(2);
if (!targets.length) {
  targets.push(
    new URL('../dist/index.html', import.meta.url).href,
    new URL('../dist/Tomato Man.html', import.meta.url).href,
  );
}

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  for (const target of targets) {
    const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    page.on('requestfailed', (r) =>
      errors.push(r.url().slice(0, 140) + ' ' + r.failure().errorText),
    );
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url().slice(0, 140));
    });
    const offline = target.endsWith('Tomato%20Man.html');
    if (offline)
      page.on('request', (r) => {
        if (r.url() !== target && !r.url().startsWith('data:'))
          errors.push('External dependency ' + r.url().slice(0, 140));
      });
    await page.goto(target, { timeout: 90000 });
    assert.deepEqual(errors, []);
    assert.equal(await page.locator('#trackGrid button').count(), 24);
    await page.locator('#play').click();
    await page.locator('#songs button').nth(3).click();
    await page.locator('#next').click();
    assert.match(await page.locator('#nowTrack').textContent(), /Rap/);
    assert.equal(await page.locator('#noteCount').textContent(), '37 notes');
    await page.locator('#start').click();
    await page.locator('body[data-scene="game"]').waitFor();
    await page.keyboard.press('p');
    await page.locator('#resume').click();
    // Reaching results requires model readiness, decoded AAC and a running audio clock.
    await page.locator('body[data-scene="result"]').waitFor({ timeout: 45000 });
    assert.match(await page.locator('#played').textContent(), /Rap.*Quick play.*Normal/);
    assert.deepEqual(errors, []);
    console.log('Passed Rap quick play, pause, resume and results for', target);
    await page.close();
  }
} finally {
  await browser.close();
}
