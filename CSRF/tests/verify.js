// Playwright smoke test -- both servers must already be running
// (npm run bank / npm run attacker) before this is started.
const { chromium } = require('playwright');

async function getBalance(page) {
  return page.evaluate(() => fetch('/balance').then(r => r.json()).then(d => d.balance));
}

async function resetBalance(page) {
  return page.evaluate(() => fetch('/reset', { method: 'POST' }).then(r => r.json()).then(d => d.balance));
}

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const bank = await context.newPage();
  const evil = await context.newPage();

  let failures = 0;
  function check(label, cond, detail) {
    const status = cond ? 'PASS' : 'FAIL';
    if (!cond) failures++;
    console.log(`[${status}] ${label}${detail ? ' — ' + detail : ''}`);
  }

  await bank.goto('http://bank.localhost:4001/');
  let balance = await getBalance(bank);
  check('initial balance is 50000', balance === 50000, 'got ' + balance);

  // ---- MODE 1: no protection — all 3 attack vectors should succeed ----
  await bank.goto('http://bank.localhost:4001/mode/1');
  await resetBalance(bank);
  await evil.goto('http://evil.localhost:4002/'); // auto-fires form attack (10000) + img attack (10000) on load
  await evil.waitForTimeout(500);
  await evil.evaluate(() => window.fireFetchAttack ? fireFetchAttack() : null);
  await evil.waitForTimeout(500);
  balance = await getBalance(bank);
  check('Mode 1: combined attacks (form+img+fetch) drop balance by 30000', balance === 20000, 'got ' + balance);

  // ---- MODE 2: CSRF token — all 3 attack vectors should be blocked ----
  await bank.goto('http://bank.localhost:4001/mode/2');
  await resetBalance(bank);
  await evil.goto('http://evil.localhost:4002/');
  await evil.waitForTimeout(500);
  await evil.evaluate(() => window.fireFetchAttack ? fireFetchAttack() : null);
  await evil.waitForTimeout(500);
  balance = await getBalance(bank);
  check('Mode 2: attacks blocked, balance stays 50000', balance === 50000, 'got ' + balance);

  // Legit same-origin transfer through the bank's own form should still work in Mode 2
  await bank.goto('http://bank.localhost:4001/');
  await bank.fill('#amount', '500');
  await bank.click('#transferForm button[type="submit"]');
  await bank.waitForTimeout(300);
  const resultText = await bank.textContent('#resultPanel');
  check('Mode 2: legit transfer via bank page succeeds', resultText.includes('Transfer completed'), resultText);

  // ---- MODE 3: SameSite=Strict — all 3 attack vectors should be blocked ----
  await bank.goto('http://bank.localhost:4001/mode/3');
  await resetBalance(bank);
  await evil.goto('http://evil.localhost:4002/');
  await evil.waitForTimeout(500);
  await evil.evaluate(() => window.fireFetchAttack ? fireFetchAttack() : null);
  await evil.waitForTimeout(500);
  balance = await getBalance(bank);
  check('Mode 3: attacks blocked, balance stays 50000', balance === 50000, 'got ' + balance);

  // Legit same-origin transfer should still work in Mode 3 too
  await bank.goto('http://bank.localhost:4001/');
  await bank.fill('#amount', '500');
  await bank.click('#transferForm button[type="submit"]');
  await bank.waitForTimeout(300);
  const resultText3 = await bank.textContent('#resultPanel');
  check('Mode 3: legit transfer via bank page succeeds', resultText3.includes('Transfer completed'), resultText3);

  await browser.close();
  console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
})();
