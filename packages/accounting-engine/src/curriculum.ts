import { ANALYST_CASES } from './analystCases.js';
import { ACCOUNTING_DRILL_TYPES, AccountingDrillType, generateAccountingDrill } from './drills.js';
import { buildFirstSaleTwoMonthCase, buildHalfUpfrontSaleCase } from './firstSale.js';
import {
  CourseTopicId,
  GUIDED_TRANSACTIONS,
  PAIRED_CONTRAST_EXERCISES,
  evaluatePairedContrast,
} from './guidedTransactions.js';
import { buildPeriodStatements } from './ledger.js';
import { dollars } from './money.js';
import { MONTHLY_CLOSE_CHAPTERS, evaluateMonthlyClose, runCanonicalCloseSequence } from './monthlyCloses.js';

export interface CourseTopicMeta {
  id: CourseTopicId;
  order: number;
  title: string;
  subtitle: string;
  keyConcepts: string[];
  recommendedDrill: AccountingDrillType;
  recommendedCloseChapter?: number;
  recommendedCaseId?: string;
}

export interface DemonstratedMilestone {
  id: string;
  topic: CourseTopicId;
  title: string;
  requirementText: string;
  /** Event keys required to earn this milestone independently */
  requiredKeys: string[];
}

export const COURSE_TOPICS: readonly CourseTopicMeta[] = [
  {
    id: 'foundations',
    order: 1,
    title: 'Foundations',
    subtitle: 'Accounting equation, balances vs. activity, accrual accounting, double entry, and statement links',
    keyConcepts: ['Assets = Liabilities + Equity', 'Point-in-time vs. period activity', 'Accrual revenue & matching', 'Debits & credits', '3-statement linkages'],
    recommendedDrill: 'statement_impact',
    recommendedCloseChapter: 1,
  },
  {
    id: 'income_statement',
    order: 2,
    title: 'Income Statement',
    subtitle: 'Revenue recognition, COGS, gross profit, OpEx, D&A, SBC, interest, taxes, net income, EPS & EBITDA bridge',
    keyConcepts: ['Revenue vs. cash collection', 'Gross Margin', 'D&A & SBC non-cash mechanics', 'EBIT → EBITDA bridge', '3-statement tax shield'],
    recommendedDrill: 'interview_3stmt',
    recommendedCloseChapter: 4,
  },
  {
    id: 'assets_wc',
    order: 3,
    title: 'Assets & Working Capital',
    subtitle: 'Cash, receivables & allowance, inventory & cost-flow, prepaids, CapEx, PP&E, accumulated depreciation, intangibles & goodwill',
    keyConcepts: ['AR & Allowance for Doubtful Accounts', 'Inventory BASE roll-forward', 'Prepaids amortization', 'CapEx vs. Repairs', 'PP&E & Goodwill'],
    recommendedDrill: 'roll_forward',
    recommendedCloseChapter: 2,
    recommendedCaseId: 'case_margin_up_inv_surge',
  },
  {
    id: 'liabilities_equity',
    order: 4,
    title: 'Liabilities & Equity',
    subtitle: 'Payables, accrued expenses, deferred revenue, debt borrowing & repayment, common stock, retained earnings, dividends & buybacks',
    keyConcepts: ['AP & Accrued Expenses', 'Deferred Revenue liability', 'Debt principal vs. interest', 'Retained Earnings bridge', 'Dividends & Treasury Stock'],
    recommendedDrill: 'repair_entry',
    recommendedCloseChapter: 3,
    recommendedCaseId: 'case_saas_upfront_cash',
  },
  {
    id: 'cash_flow',
    order: 5,
    title: 'Cash Flow Statement',
    subtitle: 'Indirect operating cash flow reconciliation, working-capital signs, investing & financing, non-cash events, and cash bridge',
    keyConcepts: ['Net Income → CFO bridge', 'Working-capital sign rules', 'CFO vs. CFI vs. CFF', 'Non-cash disclosures', 'Opening → Ending Cash reconciliation'],
    recommendedDrill: 'cfo_reconcile',
    recommendedCloseChapter: 4,
    recommendedCaseId: 'case_profit_up_cash_down',
  },
  {
    id: 'analysis',
    order: 6,
    title: 'Financial Analysis',
    subtitle: 'Margins, liquidity, leverage, working-capital days (DSO/DIO/DPO), cash conversion & numerator/denominator effects',
    keyConcepts: ['Cash conversion (CFO / NI)', 'DSO & DIO diagnostics', 'EBITDA vs. Free Cash Flow', 'Numerator vs. denominator ratio shifts'],
    recommendedDrill: 'two_period_flag',
    recommendedCaseId: 'case_same_ebitda_diff_capex',
  },
];

export const DEMONSTRATED_MILESTONES: readonly DemonstratedMilestone[] = [
  {
    id: 'ms_first_sale',
    topic: 'foundations',
    title: 'Trace a credit sale across two months (including half-upfront)',
    requirementText: 'Complete the January/February laptop sale walkthrough AND solve the $450/$450 variation independently.',
    requiredKeys: ['first_sale_complete'],
  },
  {
    id: 'ms_close_credit_month',
    topic: 'foundations',
    title: 'Close a month with credit sales cleanly',
    requirementText: 'Submit Month 1 Close with zero accounting errors and reconciled statements.',
    requiredKeys: ['close_chapter_1'],
  },
  {
    id: 'ms_cfo_reconcile',
    topic: 'cash_flow',
    title: 'Reconcile Net Income to Operating Cash Flow',
    requirementText: 'Solve a fresh indirect CFO reconciliation drill independently.',
    requiredKeys: ['drill_cfo_reconcile'],
  },
  {
    id: 'ms_interview_da',
    topic: 'income_statement',
    title: 'Walk through a 3-statement Depreciation interview question',
    requirementText: 'Complete the 3-statement D&A walkthrough with exact tax-shield impact independently.',
    requiredKeys: ['drill_interview_3stmt'],
  },
  {
    id: 'ms_profit_vs_cash',
    topic: 'analysis',
    title: 'Explain why profit rose while operating cash flow fell',
    requirementText: 'Complete Analyst Case 1 (Crestline Hardware) including AR drag math and aging-schedule update.',
    requiredKeys: ['case_profit_up_cash_down'],
  },
  {
    id: 'ms_multi_month_close',
    topic: 'liabilities_equity',
    title: 'Close a month with accruals, debt, CapEx, depreciation & deferred revenue',
    requirementText: 'Complete Month 3 or Month 4 Close cleanly.',
    requiredKeys: ['close_chapter_4'],
  },
];

/** Validate EVERY authored acceptance case, guided event, monthly close, drill, and analyst case */
export function validateAllAccountingContent(): {
  valid: boolean;
  checkedCount: number;
  errors: string[];
} {
  const errors: string[] = [];
  let checkedCount = 0;

  // 1. Acceptance Case A: Jan credit sale + Feb collection
  const fs = buildFirstSaleTwoMonthCase();
  checkedCount += 2;
  if (
    fs.january.incomeStatement.revenue !== dollars(900) ||
    fs.january.incomeStatement.cogs !== dollars(600) ||
    fs.january.incomeStatement.netIncome !== dollars(300) ||
    fs.january.cashFlowStatement.cfo !== 0 ||
    !fs.january.balanceSheet.isBalanced ||
    !fs.january.cashFlowStatement.reconcilesToBalanceSheet
  ) {
    errors.push('Acceptance Case A (January) failed numeric or identity verification');
  }
  if (
    fs.february.incomeStatement.revenue !== 0 ||
    fs.february.incomeStatement.netIncome !== 0 ||
    fs.february.cashFlowStatement.cfo !== dollars(900) ||
    (fs.february.balanceSheet.endingBalances['1000'] ?? 0) !== dollars(1900) ||
    !fs.february.balanceSheet.isBalanced ||
    !fs.february.cashFlowStatement.reconcilesToBalanceSheet
  ) {
    errors.push('Acceptance Case A (February) failed numeric or identity verification');
  }

  // 2. Acceptance Case B: Half upfront ($450 Jan / $450 Feb)
  const half = buildHalfUpfrontSaleCase();
  checkedCount += 2;
  if (
    half.january.incomeStatement.netIncome !== dollars(300) ||
    half.january.cashFlowStatement.cfo !== dollars(450) ||
    half.february.incomeStatement.netIncome !== 0 ||
    half.february.cashFlowStatement.cfo !== dollars(450) ||
    !half.january.balanceSheet.isBalanced ||
    !half.february.balanceSheet.isBalanced
  ) {
    errors.push('Acceptance Case B (Half-Upfront $450/$450) failed verification');
  }

  // 3. All Guided Transactions
  for (const gt of GUIDED_TRANSACTIONS) {
    const st = buildPeriodStatements({
      periodId: '2026-02',
      periodLabel: gt.title,
      openingBalances: gt.openingBalances,
      entries: gt.canonicalEntries,
    });
    checkedCount += 1;
    if (!st.balanceSheet.isBalanced || !st.cashFlowStatement.reconcilesToBalanceSheet) {
      errors.push(`Guided transaction ${gt.id} failed accounting identities`);
    }
    if (st.incomeStatement.netIncome !== gt.expectedNetIncomeDelta) {
      errors.push(`Guided transaction ${gt.id} NI mismatch`);
    }
    if (st.cashFlowStatement.cfo !== gt.expectedCfoDelta) {
      errors.push(`Guided transaction ${gt.id} CFO mismatch`);
    }
  }

  // 4. All Paired Contrasts
  for (const pair of PAIRED_CONTRAST_EXERCISES) {
    const { statementsA, statementsB } = evaluatePairedContrast(pair);
    checkedCount += 2;
    if (
      !statementsA.balanceSheet.isBalanced ||
      !statementsB.balanceSheet.isBalanced ||
      !statementsA.cashFlowStatement.reconcilesToBalanceSheet ||
      !statementsB.cashFlowStatement.reconcilesToBalanceSheet
    ) {
      errors.push(`Paired contrast ${pair.id} failed accounting identities`);
    }
  }

  // 5. All 4 Sequential Monthly Closes + Roll-Forward Continuity + Balanced-But-Wrong Trap Detection
  const seq = runCanonicalCloseSequence();
  for (let i = 0; i < seq.length; i++) {
    const st = seq[i];
    checkedCount += 1;
    if (!st.balanceSheet.isBalanced || !st.cashFlowStatement.reconcilesToBalanceSheet) {
      errors.push(`Monthly close chapter ${i + 1} failed identity check`);
    }
    if (i > 0) {
      const prevEnd = seq[i - 1].balanceSheet.endingBalances;
      const curOpen = st.openingBalances;
      for (const k of Object.keys({ ...prevEnd, ...curOpen })) {
        const a = prevEnd[k as keyof typeof prevEnd] ?? 0;
        const b = curOpen[k as keyof typeof curOpen] ?? 0;
        if (a !== b) {
          errors.push(`Month ${i + 1} opening mismatch on account ${k}: prev=${a} open=${b}`);
        }
      }
    }
  }

  // Verify Chapter 1 trap (expensing inventory) balances BS yet triggers exact diagnostic!
  const ch1 = MONTHLY_CLOSE_CHAPTERS[0];
  const trapEntries = ch1.documents.flatMap((d) =>
    d.id === 'm1-doc1' && d.commonTrapEntries ? d.commonTrapEntries : d.expectedEntries,
  );
  const trapReport = evaluateMonthlyClose({
    chapter: ch1,
    openingBalances: ch1.defaultOpeningBalances,
    userEntries: trapEntries,
  });
  checkedCount += 1;
  if (
    !trapReport.balanceSheetBalanced ||
    trapReport.isPerfect ||
    !trapReport.issues.some((x) => x.errorPatternTag === 'expensed_inventory_purchase')
  ) {
    errors.push('Chapter 1 balanced-but-wrong inventory trap diagnostic failed');
  }

  // 6. All 7 Drill Types
  for (const dt of ACCOUNTING_DRILL_TYPES) {
    for (let i = 0; i < 3; i++) {
      const q = generateAccountingDrill(dt.id, `val-${dt.id}-${i}`);
      checkedCount += 1;
      if (!q.prompt || !q.explanation) {
        errors.push(`Drill ${dt.id} produced incomplete question`);
      }
    }
  }

  // 7. All 4 Analyst Cases
  for (const ac of ANALYST_CASES) {
    checkedCount += 1;
    if (!ac.hypotheses.some((h) => h.isSupportedByStatements) || !ac.disclosureOptions.some((d) => d.isBest)) {
      errors.push(`Analyst case ${ac.id} missing valid answers`);
    }
  }

  return { valid: errors.length === 0, checkedCount, errors };
}
