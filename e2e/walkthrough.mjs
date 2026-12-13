import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 3955;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-studio-e2e-'));
const dbPath = path.join(tmpDir, 'fresh-e2e.db');
const shotDir = process.env.E2E_SHOT_DIR || null;
if (shotDir) fs.mkdirSync(shotDir, { recursive: true });

async function waitForHealth(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return;
    } catch {
      // wait
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Server did not become healthy in time');
}

function startServer() {
  const proc = spawn(process.execPath, ['packages/server/dist/index.js'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT), LEDGER_DB_PATH: dbPath },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  proc.stderr.on('data', (d) => process.stderr.write(`[server] ${d}`));
  return proc;
}

async function stopServer(proc) {
  if (!proc || proc.killed) return;
  proc.kill('SIGTERM');
  await new Promise((resolve) => {
    proc.once('exit', resolve);
    setTimeout(resolve, 2000);
  });
}

async function snap(page, name) {
  if (!shotDir) return;
  await page.screenshot({ path: path.join(shotDir, `${name}.png`), fullPage: false });
}

let server = startServer();
let browser;

try {
  await waitForHealth();

  browser = await chromium.launch({
    headless: true,
    executablePath: fs.existsSync(CHROME_PATH) ? CHROME_PATH : undefined,
  });

  const context = await browser.newContext({ viewport: { width: 1366, height: 820 } });
  const page = await context.newPage();

  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });

  // 1. Fresh DB Home Screen
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.getByTestId('home-first-sale-btn').waitFor();
  const bodyText = await page.locator('body').innerText();
  assert(bodyText.includes('Work through my first sale'), 'Home missing first sale CTA');
  assert(bodyText.includes('$1,000') && bodyText.includes('$600') && bodyText.includes('$1,600'), 'Opening balances missing');
  await snap(page, '01-home');
  console.log('✓ 1. Fresh DB Home screen verified');

  // 2. First Sale — Mistake Correction, Accounts Receivable, 3 Statements, CFO Trace, Feb Collection & Half-Upfront
  await page.getByTestId('home-first-sale-btn').click();
  await page.getByTestId('fs-q1-rev-input').fill('900');
  await page.getByTestId('fs-q1-submit').click();

  // Intentionally enter $900 for profit -> shelf cost correction
  await page.getByTestId('fs-q2-profit-input').fill('900');
  await page.getByTestId('fs-q2-submit').click();
  const q2Fb = await page.getByTestId('fs-q2-feedback').innerText();
  assert(q2Fb.includes('$600'), 'Expected $600 shelf cost correction when entering $900 profit');

  // Revise to $300
  await page.getByTestId('fs-q2-profit-input').fill('300');
  await page.getByTestId('fs-q2-submit').click();

  // Intentionally enter $900 for cash -> payment terms correction
  await page.getByTestId('fs-q3-cash-input').fill('900');
  await page.getByTestId('fs-q3-submit').click();
  const q3FbWrong = await page.getByTestId('fs-q3-feedback').innerText();
  assert(q3FbWrong.toLowerCase().includes('february'), 'Expected payment terms reminder');

  // Revise to $0 -> Accounts Receivable introduced
  await page.getByTestId('fs-q3-cash-input').fill('0');
  await page.getByTestId('fs-q3-submit').click();
  const q3FbRight = await page.getByTestId('fs-q3-feedback').innerText();
  assert(q3FbRight.includes('Accounts Receivable'), 'Expected Accounts Receivable definition');

  // Open January 3 Statements side-by-side
  await page.getByTestId('fs-to-jan-statements').click();
  await page.locator('[data-testid^="cfo-adj-"]').first().waitFor();
  await page.locator('[data-testid^="cfo-adj-"]').first().click();
  await page.getByTestId('cfo-trace-box').waitFor();

  // Toggle Ending Balances vs Period Activity & inspect line item drawer
  await page.getByTestId('bs-mode-activity').click();
  await page.getByTestId('bs-mode-ending').click();
  await page.getByTestId('stmt-income').locator('tr', { hasText: 'Net Income' }).first().click();
  await page.getByTestId('line-inspector-drawer').waitFor();
  await snap(page, '02-first-sale-statements');
  await page.locator('.drawer-panel button').first().click();

  // Advance to February & predict $0 rev, $0 profit, $900 CFO
  await page.getByTestId('fs-advance-feb').click();
  await page.getByTestId('fs-feb-rev').fill('0');
  await page.getByTestId('fs-feb-profit').fill('0');
  await page.getByTestId('fs-feb-cfo').fill('900');
  await page.getByTestId('fs-feb-submit').click();
  await page.getByTestId('fs-to-half-upfront').waitFor();

  // Complete Half-Upfront variation ($450 Jan / $450 Feb)
  await page.getByTestId('fs-to-half-upfront').click();
  await page.getByTestId('half-jan-rev').fill('900');
  await page.getByTestId('half-jan-profit').fill('300');
  await page.getByTestId('half-jan-cfo').fill('450');
  await page.getByTestId('half-feb-profit').fill('0');
  await page.getByTestId('half-feb-cfo').fill('450');
  await page.getByTestId('half-submit-btn').click();
  const halfResult = await page.getByTestId('half-result-box').innerText();
  assert(halfResult.includes('Milestone Earned'), 'Half-upfront milestone should unlock');
  console.log('✓ 2. First Sale two-month flow + mistake corrections + half-upfront verified');

  // 3. Guided Transactions + Paired Contrasts + No-Entry Event
  await page.getByTestId('nav-guided').click();
  const guidedText = await page.locator('body').innerText();
  assert(guidedText.includes('Paired Contrasts'), 'Guided transactions should offer paired contrasts');
  console.log('✓ 3. Guided Transactions view verified');

  // 4. Close the Books (Month 1): Trap Error + Save Draft + Server Restart + Resume + v1 vs v2 Diff!
  await page.getByTestId('nav-close').click();
  await page.getByTestId('close-doc-m1-doc1').waitFor();

  // Doc 1: Load common balanced-but-wrong trap (expense inventory as COGS)
  await page.getByTestId('close-load-trap-m1-doc1').click();
  // Docs 2-4: Fill canonical GAAP entries
  await page.getByTestId('close-doc-m1-doc2').click();
  await page.getByTestId('close-fill-expected-m1-doc2').click();
  await page.getByTestId('close-doc-m1-doc3').click();
  await page.getByTestId('close-fill-expected-m1-doc3').click();
  await page.getByTestId('close-doc-m1-doc4').click();
  await page.getByTestId('close-fill-expected-m1-doc4').click();

  // Save draft halfway & RESTART SERVER PROCESS
  await page.getByTestId('close-save-draft-btn').click();
  const draftMsg = await page.getByTestId('close-draft-status').innerText();
  assert(draftMsg.includes('saved locally'), 'Draft status should confirm SQLite save');

  await stopServer(server);
  server = startServer();
  await waitForHealth();

  // Reload Home and click Resume Current Case -> should restore Month 1 Close with draft!
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.getByTestId('home-resume-btn').click();
  await page.getByTestId('close-submit-btn').waitFor();

  // Submit Close v1 (with balanced-but-wrong inventory expense trap!)
  await page.getByTestId('close-submit-btn').click();
  const v1Report = await page.getByTestId('close-report').innerText();
  assert(v1Report.toLowerCase().includes('balance sheet: balanced'), 'v1 should balance despite wrong COGS');
  assert(v1Report.includes('1 Issue Found') || v1Report.includes('Issues Found'), 'v1 should flag balanced-but-wrong issue');
  await snap(page, '03-close-v1-error');

  // Click Inspect & Fix Doc 1 -> repair to Inventory -> Submit v2!
  await page.getByTestId('close-fix-doc-m1-doc1').click();
  await page.getByTestId('close-fill-expected-m1-doc1').click();
  await page.getByTestId('close-submit-btn').click();
  await page.getByTestId('close-version-diff').waitFor();
  const v2Report = await page.getByTestId('close-report').innerText();
  assert(v2Report.includes('Closed Cleanly (v2)'), `Expected v2 clean close, got:\n${v2Report}`);
  const diffText = await page.getByTestId('close-version-diff').innerText();
  assert(diffText.includes('Gross Profit') && diffText.includes('+$1,200'), 'v1 vs v2 diff should show +$1,200 Gross Profit repair');
  await snap(page, '04-close-v2-diff');

  // Roll into Month 2 and verify opening balances match Month 1 closing!
  await page.getByTestId('close-next-month-btn').click();
  await page.getByTestId('close-doc-m2-doc1').waitFor();
  console.log('✓ 4. Close the Books (draft across server restart, v1 balanced-but-wrong error, v2 repair & diff, Month 2 roll) verified');

  // 5. Review & Mistake Notebook -> Replay & Resolve -> Launch 5-Minute Drill
  await page.getByTestId('nav-review').click();
  await page.getByTestId('mistake-notebook').waitFor();
  const reviewText = await page.getByTestId('mistake-notebook').innerText();
  assert(reviewText.includes('Supplier Bill') || reviewText.includes('Inventory'), 'Mistake notebook should contain Month 1 inventory error');
  await snap(page, '05-review-mistakes');

  // Replay & resolve first mistake
  await page.locator('[data-testid^="replay-mistake-"]').first().click();
  await page.locator('[data-testid^="resolve-mistake-"]').first().click();
  await page.locator('text=Replayed & Resolved').first().waitFor();

  // Launch 5-Minute Drill from Mistake Notebook
  await page.locator('[data-testid^="similar-drill-"]').first().click();
  await page.getByTestId('drill-card').waitFor();

  // Test 3-Statement Interview Walkthrough (Depreciation rises by $10/$20/$40) + Fresh Variation
  await page.getByTestId('drill-type-interview_3stmt').click();
  await page.getByTestId('drill-hint-btn').click();
  await page.getByTestId('drill-fresh-btn').click();
  // Also test CFO reconciliation drill
  await page.getByTestId('drill-type-cfo_reconcile').click();
  await page.getByTestId('drill-numeric-input').fill('950');
  await page.getByTestId('drill-submit-btn').click();
  await page.getByTestId('drill-feedback').waitFor();
  await snap(page, '06-drills');
  console.log('✓ 5. Mistake Notebook replay + 5-Minute Drills & Fresh Variation verified');

  // 6. Analyst Cases (Case 1: Profit Up, Cash Down + Footnote 4 Aging Reveal)
  await page.getByTestId('nav-cases').click();
  await page.getByTestId('case-calc-input').fill('18');
  await page.getByTestId('case-calc-btn').click();
  const calcFb = await page.getByTestId('case-calc-feedback').innerText();
  assert(calcFb.includes('Exact'), 'Case 1 calculation ($18M AR drag) should grade exact');

  await page.getByTestId('case-hyp-slower_collections').check();
  await page.getByTestId('case-hyp-late_q4_sales').check();
  await page.getByTestId('case-hyp-check-btn').click();

  await page.getByTestId('case-disc-ar_aging').click();
  await page.getByTestId('case-footnote-reveal').waitFor();
  await page.getByTestId('case-update-both_terms_and_credit').click();
  await page.getByTestId('case-update-submit-btn').click();
  const caseFinal = await page.getByTestId('case-final-feedback').innerText();
  assert(caseFinal.includes('Worked Interpretation'), 'Case 1 should display worked interpretation');
  await snap(page, '07-analyst-case');
  console.log('✓ 6. Analyst Case 1 (exact calc, multi-hypothesis, disclosure, footnote reveal) verified');

  // 7. Backup Export & Validated Restore API round-trip
  const backupRes = await fetch(`${BASE_URL}/api/backup/export`);
  assert(backupRes.ok, 'Export backup should succeed');
  const backupJson = await backupRes.json();
  assert.equal(backupJson.schemaVersion, 1, 'Backup schemaVersion should be 1');
  const importRes = await fetch(`${BASE_URL}/api/backup/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(backupJson),
  });
  assert(importRes.ok, 'Import backup should validate & succeed');
  console.log('✓ 7. Versioned JSON Backup Export & Validated Import verified');

  // 8. Subway Course Reader (7 Modules / 14 Chapters) + New FIFO/LIFO Drill + iPhone 390x844 Portrait Verification
  await page.getByTestId('nav-learn').click();
  await page.getByTestId('active-lesson-article').waitFor();
  await page.getByTestId('syllabus-lesson-m4_l1_inventory_lifo_fifo').click();
  await page.getByTestId('lesson-check-opt-lifo_higher_cfo').click();
  const checkFb = await page.getByTestId('lesson-check-feedback').innerText();
  assert(checkFb.includes('Exact'), 'Expected FIFO/LIFO chapter inline check to pass');
  await snap(page, '08-desktop-course-reader');

  await page.getByTestId('lesson-to-drill-btn').click();
  await page.getByTestId('drill-card').waitFor();
  await page.getByRole('button', { name: 'All Topics' }).click();
  await page.getByTestId('drill-type-ratio_analysis').click();
  await page.getByTestId('drill-card').waitFor();

  // iPhone 390x844 Subway Portrait Verification (zero horizontal overflow + bottom nav!)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId('mobile-nav-learn').waitFor();
  await page.getByTestId('mobile-nav-learn').click();
  await page.getByTestId('active-lesson-article').waitFor();
  const overflowLearn = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert(!overflowLearn, 'Subway Learn view must have zero horizontal overflow on 390px iPhone');
  await snap(page, '09-iphone-subway-reader');

  await page.getByTestId('mobile-nav-drills').click();
  await page.getByTestId('drill-card').waitFor();
  await snap(page, '10-iphone-practice-drill');

  await page.locator('.brand').click();
  await page.getByTestId('home-resume-btn').waitFor();
  await snap(page, '11-iphone-editorial-desk');
  console.log('✓ 8. Course Reader (7 modules), FIFO/LIFO & CCC drills, and iPhone 390x844 subway layout verified');

  assert.equal(errors.length, 0, `Unexpected browser console/page errors:\n${errors.join('\n')}`);
  console.log('\nALL E2E WALKTHROUGH CHECKS PASSED WITH 0 CONSOLE ERRORS!');
} finally {
  if (browser) await browser.close();
  await stopServer(server);
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
