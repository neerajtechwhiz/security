// Playwright smoke test. Both servers must already be running:
//   npm run bank  &&  npm run attacker  &&  npm test
const { chromium } = require('playwright');

const BANK = 'http://localhost:3001';
const ATTACKER = 'http://localhost:3002';

const pages = [
  { name: 'unprotected', url: `${BANK}/unprotected` },
  { name: 'x-frame-options', url: `${BANK}/x-frame-options` },
  { name: 'csp-protected', url: `${BANK}/csp-protected` },
  { name: 'sandbox-demo', url: `${BANK}/sandbox-demo` },
  { name: 'attacker', url: `${ATTACKER}/` },
];
const viewports = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

// These console errors are the protections working as intended, not bugs
const EXPECTED_ERRORS = [/X-Frame-Options/, /frame-ancestors/];

let failures = 0;
const fail = (msg) => { failures++; console.error('FAIL:', msg); };
const pass = (msg) => console.log('PASS:', msg);

(async () => {
  const browser = await chromium.launch();

  // 1. Responsive check: no horizontal overflow, no unexpected console errors
  for (const vp of viewports) {
    const context = await browser.newContext({ viewport: vp });
    for (const p of pages) {
      const page = await context.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      await page.goto(p.url, { waitUntil: 'load' });
      await page.waitForTimeout(1200); // let async fetch/postMessage tests resolve
      const [scrollWidth, clientWidth] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      if (scrollWidth > clientWidth) fail(`${p.name} @ ${vp.name}: horizontal overflow (${scrollWidth}px > ${clientWidth}px)`);
      else pass(`${p.name} @ ${vp.name}: no horizontal overflow`);

      const unexpected = errors.filter((e) => !EXPECTED_ERRORS.some((re) => re.test(e)));
      if (unexpected.length) fail(`${p.name} @ ${vp.name}: unexpected console errors: ${JSON.stringify(unexpected)}`);
      await page.close();
    }
    await context.close();
  }

  // 2. Interaction check: tabs, overlay toggle, clickjack alert, bank alert, sandbox results
  const context = await browser.newContext();
  const page = await context.newPage();
  const dialogs = [];
  page.on('dialog', async (d) => { dialogs.push(d.message()); await d.accept(); });

  await page.goto(`${ATTACKER}/`);
  await page.click('#btn-tab2');
  (await page.locator('#tab2').evaluate((el) => el.classList.contains('active')))
    ? pass('tab switching works') : fail('tab switching broken');

  await page.click('#btn-tab1');
  await page.check('#tab1 input[type=checkbox]');
  (await page.locator('#frame1').evaluate((el) => el.classList.contains('visible')))
    ? pass('overlay toggle works') : fail('overlay toggle broken');

  // alert() from a cross-origin iframe is a silent no-op in real Chrome (92+), so the
  // real proof is the bank button's own text changing inside the iframe, not a dialog.
  await page.click('#tab1 .prize-btn', { force: true }); // real click always lands on the hidden iframe on top
  await page.waitForTimeout(500);
  (await page.frameLocator('#frame1').locator('#transferBtn').textContent())?.includes('Transfer confirmed')
    ? pass('clickjacking: click reaches the hidden bank button') : fail('clickjacking: click did not reach the hidden bank button');

  await page.goto(`${BANK}/unprotected`);
  await page.click('.btn-danger');
  await page.waitForTimeout(300);
  dialogs.includes('Transfer confirmed')
    ? pass('bank "Confirm Transfer" button works') : fail('bank "Confirm Transfer" button broken');

  const sandboxLogs = [];
  page.on('console', (m) => { if (/^\[sandbox:/.test(m.text())) sandboxLogs.push(m.text()); });
  await page.goto(`${BANK}/sandbox-demo`);
  await page.waitForTimeout(4000); // the 4 phases now run in a deliberately paced, sequential walkthrough
  const stuck = await page.locator('.test-status').evaluateAll((els) => els.filter((el) => ['queued', 'running…', '…'].includes(el.textContent.trim())).length);
  stuck === 0 ? pass('sandbox test pills all resolved') : fail(`${stuck} sandbox test pill(s) stuck on pending`);
  sandboxLogs.length > 0
    ? pass(`sandbox tests logged to console (${sandboxLogs.length} lines)`) : fail('no sandbox test results were logged to the console');

  await context.close();
  await browser.close();

  console.log(failures ? `\n${failures} check(s) failed.` : '\nAll checks passed.');
  process.exitCode = failures ? 1 : 0;
})();
