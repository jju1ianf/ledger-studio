import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MONTHLY_CLOSE_CHAPTERS } from '@ledger-studio/accounting-engine';
import { createApp } from '../src/app.js';
import { LedgerDatabase } from '../src/db.js';

function startTestServer(db: LedgerDatabase): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  return new Promise((resolve) => {
    const app = createApp(db);
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () => new Promise<void>((res) => server.close(() => res())),
      });
    });
  });
}

async function api(baseUrl: string, method: string, urlPath: string, body?: unknown) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

const tempDirs: string[] = [];
afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('Ledger Studio SQLite Backend & API', () => {
  it('saves mid-close drafts across restart, preserves buggy v1 submission, compares v1 vs repaired v2, and rolls opening balances into Month 2', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-studio-test-'));
    tempDirs.push(tmpDir);
    const dbPath = path.join(tmpDir, 'test.db');

    const db1 = new LedgerDatabase(dbPath);
    const srv1 = await startTestServer(db1);

    const ch1 = MONTHLY_CLOSE_CHAPTERS[0];
    // Save halfway draft (first 2 docs)
    const partialEntries = ch1.documents.slice(0, 2).flatMap((d) => d.expectedEntries);
    await api(srv1.baseUrl, 'PUT', '/api/close/1/draft', { entries: partialEntries });

    await srv1.close();
    db1.close();

    // Restart and confirm draft persisted
    const db2 = new LedgerDatabase(dbPath);
    const srv2 = await startTestServer(db2);
    const loaded = await api(srv2.baseUrl, 'GET', '/api/close/1');
    expect(loaded.data.draftEntries.length).toBe(partialEntries.length);

    // Submit v1 with balanced-but-wrong inventory expense bug!
    const buggyEntries = ch1.documents.flatMap((d) =>
      d.id === 'm1-doc1' && d.commonTrapEntries ? d.commonTrapEntries : d.expectedEntries,
    );
    const v1 = await api(srv2.baseUrl, 'POST', '/api/close/1/submit', { entries: buggyEntries });
    expect(v1.status).toBe(201);
    expect(v1.data.submission.version).toBe(1);
    expect(v1.data.report.isPerfect).toBe(false);
    expect(v1.data.report.balanceSheetBalanced).toBe(true);
    expect(v1.data.report.issues[0].errorPatternTag).toBe('expensed_inventory_purchase');

    // Repair and submit v2 -> preserves v1, produces versionDiff, unlocks milestone!
    const cleanEntries = ch1.documents.flatMap((d) => d.expectedEntries);
    const v2 = await api(srv2.baseUrl, 'POST', '/api/close/1/submit', { entries: cleanEntries });
    expect(v2.data.submission.version).toBe(2);
    expect(v2.data.report.isPerfect).toBe(true);
    expect(v2.data.submissions.length).toBe(2);
    expect(v2.data.versionDiff.find((d: { label: string }) => d.label === 'Gross Profit').delta).toBe(120000);

    // Verify Month 2 opens at Month 1's exact closing balances!
    const m2 = await api(srv2.baseUrl, 'GET', '/api/close/2');
    expect(m2.data.openingBalances['1000']).toBe(v2.data.submission.statements.balanceSheet.endingBalances['1000']);
    expect(m2.data.openingBalances['3200']).toBe(v2.data.submission.statements.balanceSheet.endingBalances['3200']);

    await srv2.close();
    db2.close();
  });

  it('exports versioned JSON and validates imports cleanly', async () => {
    const db = new LedgerDatabase(':memory:');
    const srv = await startTestServer(db);

    await api(srv.baseUrl, 'POST', '/api/mistakes', {
      source: 'Drill',
      topic: 'cash_flow',
      patternTag: 'reversed_working_capital_sign',
      title: 'Reversed AR sign',
      originalFacts: 'AR rose $400',
      userAnswer: '+$400',
      correctTreatment: '-$400',
    });

    const exp = await api(srv.baseUrl, 'GET', '/api/backup/export');
    expect(exp.status).toBe(200);
    expect(exp.data.app).toBe('ledger-studio');
    expect(exp.data.schemaVersion).toBe(1);

    const bad = await api(srv.baseUrl, 'POST', '/api/backup/import', { app: 'wrong', schemaVersion: 99 });
    expect(bad.status).toBe(400);

    const db2 = new LedgerDatabase(':memory:');
    const srv2 = await startTestServer(db2);
    const imp = await api(srv2.baseUrl, 'POST', '/api/backup/import', exp.data);
    expect(imp.status).toBe(200);
    expect(imp.data.importedMistakes).toBe(1);

    await srv.close();
    await srv2.close();
    db.close();
    db2.close();
  });
});
