import { describe, expect, it } from 'vitest';
import {
  MONTHLY_CLOSE_CHAPTERS,
  buildFirstSaleTwoMonthCase,
  buildHalfUpfrontSaleCase,
  buildPeriodStatements,
  compareStatementVersions,
  dollars,
  evaluateMonthlyClose,
  generateAccountingDrill,
  gradeAccountingDrill,
  parseDollarInput,
  runCanonicalCloseSequence,
  validateAllAccountingContent,
  validateJournalEntry,
} from '../src/index.js';

describe('Double-Entry Accounting Engine & Identities', () => {
  it('validates balanced debits = credits, rejects unbalanced entries, and supports legitimate no-entry events', () => {
    expect(parseDollarInput('$1,250')).toBe(125000);
    expect(parseDollarInput('($600)')).toBe(-60000);

    const bad = validateJournalEntry({
      id: 'bad-1',
      date: '2026-01-10',
      periodId: '2026-01',
      description: 'Unbalanced',
      lines: [
        { account: '1000', debit: dollars(500), credit: 0 },
        { account: '4000', debit: 0, credit: dollars(400) },
      ],
    });
    expect(bad.valid).toBe(false);

    const noEntry = validateJournalEntry({
      id: 'no-entry',
      date: '2026-01-12',
      periodId: '2026-01',
      description: 'Signed order before performance',
      lines: [],
      isNoEntry: true,
    });
    expect(noEntry.valid).toBe(true);
  });

  it('Acceptance Case A: Jan $900 credit sale ($600 laptop) & Feb $900 collection across all three statements', () => {
    const res = buildFirstSaleTwoMonthCase();

    // January
    expect(res.january.incomeStatement.revenue).toBe(dollars(900));
    expect(res.january.incomeStatement.cogs).toBe(dollars(600));
    expect(res.january.incomeStatement.netIncome).toBe(dollars(300));
    expect(res.january.cashFlowStatement.cfo).toBe(0);
    expect(res.january.balanceSheet.endingBalances['1000']).toBe(dollars(1000));
    expect(res.january.balanceSheet.endingBalances['1100']).toBe(dollars(900));
    expect(res.january.balanceSheet.endingBalances['1200']).toBe(0);
    expect(res.january.balanceSheet.totalAssets).toBe(dollars(1900));
    expect(res.january.balanceSheet.isBalanced).toBe(true);
    expect(res.january.cashFlowStatement.reconcilesToBalanceSheet).toBe(true);

    // Check indirect CFO reconciliation items in January: +300 NI, -900 AR, +600 Inv = 0
    const arAdj = res.january.cashFlowStatement.operatingAdjustments.find((a) => a.accountCode === '1100');
    const invAdj = res.january.cashFlowStatement.operatingAdjustments.find((a) => a.accountCode === '1200');
    expect(arAdj?.amount).toBe(-dollars(900));
    expect(invAdj?.amount).toBe(dollars(600));

    // February
    expect(res.february.incomeStatement.revenue).toBe(0);
    expect(res.february.incomeStatement.netIncome).toBe(0);
    expect(res.february.cashFlowStatement.cfo).toBe(dollars(900));
    expect(res.february.balanceSheet.endingBalances['1000']).toBe(dollars(1900));
    expect(res.february.balanceSheet.endingBalances['1100']).toBe(0);
    expect(res.february.balanceSheet.isBalanced).toBe(true);
    expect(res.february.cashFlowStatement.reconcilesToBalanceSheet).toBe(true);
  });

  it('Acceptance Case B: Half-upfront variation ($450 Jan + $450 Feb) keeps Jan profit at $300 and CFO at $450 each month', () => {
    const res = buildHalfUpfrontSaleCase();
    expect(res.january.incomeStatement.revenue).toBe(dollars(900));
    expect(res.january.incomeStatement.netIncome).toBe(dollars(300));
    expect(res.january.cashFlowStatement.cfo).toBe(dollars(450));
    expect(res.january.balanceSheet.endingBalances['1000']).toBe(dollars(1450));
    expect(res.january.balanceSheet.endingBalances['1100']).toBe(dollars(450));
    expect(res.january.balanceSheet.isBalanced).toBe(true);

    expect(res.february.incomeStatement.revenue).toBe(0);
    expect(res.february.incomeStatement.netIncome).toBe(0);
    expect(res.february.cashFlowStatement.cfo).toBe(dollars(450));
    expect(res.february.balanceSheet.endingBalances['1000']).toBe(dollars(1900));
    expect(res.february.balanceSheet.endingBalances['1100']).toBe(0);
    expect(res.february.balanceSheet.isBalanced).toBe(true);
  });

  it('handles non-cash investing/financing events separately without breaking cash reconciliation', () => {
    const st = buildPeriodStatements({
      periodId: '2026-05',
      periodLabel: 'May 2026',
      openingBalances: { '1000': dollars(1000), '3000': dollars(1000) },
      entries: [
        {
          id: 'nc-1',
          date: '2026-05-05',
          periodId: '2026-05',
          description: 'Acquired equipment directly with a seller note payable',
          cashFlowTag: 'noncash',
          lines: [
            { account: '1500', debit: dollars(5000), credit: 0 },
            { account: '2500', debit: 0, credit: dollars(5000) },
          ],
        },
      ],
    });
    expect(st.balanceSheet.isBalanced).toBe(true);
    expect(st.cashFlowStatement.cfo).toBe(0);
    expect(st.cashFlowStatement.cfi).toBe(0);
    expect(st.cashFlowStatement.cff).toBe(0);
    expect(st.cashFlowStatement.nonCashDisclosures.length).toBe(1);
    expect(st.cashFlowStatement.reconcilesToBalanceSheet).toBe(true);
  });

  it('maintains exact opening/closing continuity across all 4 monthly closes and detects balanced-but-wrong errors', () => {
    const seq = runCanonicalCloseSequence();
    expect(seq.length).toBe(4);
    for (let i = 0; i < seq.length; i++) {
      expect(seq[i].balanceSheet.isBalanced).toBe(true);
      expect(seq[i].cashFlowStatement.reconcilesToBalanceSheet).toBe(true);
      if (i > 0) {
        expect(seq[i].openingBalances).toEqual(
          Object.fromEntries(
            Object.entries(seq[i - 1].balanceSheet.endingBalances).filter(([, v]) => v !== 0),
          ),
        );
      }
    }

    // Balanced-but-wrong test 1: Expensing inventory on purchase in Month 1
    const ch1 = MONTHLY_CLOSE_CHAPTERS[0];
    const buggyEntries = ch1.documents.flatMap((d) =>
      d.id === 'm1-doc1' && d.commonTrapEntries ? d.commonTrapEntries : d.expectedEntries,
    );
    const report = evaluateMonthlyClose({
      chapter: ch1,
      openingBalances: ch1.defaultOpeningBalances,
      userEntries: buggyEntries,
    });
    expect(report.balanceSheetBalanced).toBe(true); // Still balances!
    expect(report.isPerfect).toBe(false);
    expect(report.issues[0].errorPatternTag).toBe('expensed_inventory_purchase');

    // Compare buggy v1 vs corrected v2
    const diffs = compareStatementVersions(report.userStatements, report.expectedStatements);
    const gpDiff = diffs.find((d) => d.label === 'Gross Profit');
    expect(gpDiff?.delta).toBe(dollars(1200));

    // Balanced-but-wrong test 2: Booking customer deposit as immediate revenue in Month 4
    const ch4 = MONTHLY_CLOSE_CHAPTERS[3];
    const depositBug = ch4.documents.flatMap((d) =>
      d.id === 'm4-doc4' && d.commonTrapEntries ? d.commonTrapEntries : d.expectedEntries,
    );
    const depReport = evaluateMonthlyClose({
      chapter: ch4,
      openingBalances: ch4.defaultOpeningBalances,
      userEntries: depositBug,
    });
    expect(depReport.balanceSheetBalanced).toBe(true);
    expect(depReport.issues.some((i) => i.errorPatternTag === 'deposit_as_earned_revenue')).toBe(true);
  });

  it('awards partial credit on drill statement cells and validates all authored content', () => {
    const q = generateAccountingDrill('interview_3stmt', 'seed-int-1');
    const exact = Object.fromEntries(q.cells!.map((c) => [c.key, c.expectedCents]));
    expect(gradeAccountingDrill(q, { cellCents: exact }).status).toBe('correct');

    // Flip sign on CFO -> partial credit!
    const partialMap = { ...exact, cfo: -exact.cfo };
    const partialRes = gradeAccountingDrill(q, { cellCents: partialMap });
    expect(partialRes.status).toBe('partial');
    expect(partialRes.scoreFraction).toBeGreaterThan(0.5);
    expect(partialRes.scoreFraction).toBeLessThan(1);

    const validation = validateAllAccountingContent();
    expect(validation.errors).toEqual([]);
    expect(validation.valid).toBe(true);
  });
});
