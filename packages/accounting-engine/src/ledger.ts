import { AccountCode, CHART_OF_ACCOUNTS, getAccount } from './accounts.js';
import { Cents, formatMoney } from './money.js';

export type CashFlowClassification = 'operating' | 'investing' | 'financing' | 'noncash';

export interface JournalLine {
  account: AccountCode;
  debit: Cents;
  credit: Cents;
  memo?: string;
}

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  periodId: string; // YYYY-MM
  description: string;
  sourceDocId?: string;
  lines: JournalLine[];
  /** Explicit classification for cash lines (and noncash investing/financing disclosure) */
  cashFlowTag?: CashFlowClassification;
  isAdjustment?: boolean;
  /** True for legitimate "no journal entry today" events (e.g., signing an unperformed order) */
  isNoEntry?: boolean;
}

/** Map of AccountCode -> balance expressed in that account's NORMAL sign (positive = normal balance) */
export type AccountBalances = Partial<Record<AccountCode, Cents>>;

export interface EntryValidationResult {
  valid: boolean;
  totalDebits: Cents;
  totalCredits: Cents;
  errors: string[];
}

export function validateJournalEntry(entry: JournalEntry): EntryValidationResult {
  const errors: string[] = [];
  if (entry.isNoEntry) {
    if (entry.lines.length > 0) {
      errors.push('A "no entry" record must not contain debit/credit lines.');
    }
    return { valid: errors.length === 0, totalDebits: 0, totalCredits: 0, errors };
  }
  if (entry.lines.length < 2) {
    errors.push('A journal entry must have at least two lines (debit and credit).');
  }
  let totalDebits = 0;
  let totalCredits = 0;
  for (const line of entry.lines) {
    try {
      getAccount(line.account);
    } catch {
      errors.push(`Unknown account code: ${line.account}`);
    }
    if (!Number.isInteger(line.debit) || !Number.isInteger(line.credit)) {
      errors.push(`Amounts must be exact integer cents on account ${line.account}.`);
    }
    if (line.debit < 0 || line.credit < 0) {
      errors.push(`Debit and credit amounts must be non-negative on account ${line.account}.`);
    }
    if (line.debit > 0 && line.credit > 0) {
      errors.push(`A single line cannot have both a debit and a credit (${line.account}).`);
    }
    if (line.debit === 0 && line.credit === 0) {
      errors.push(`Line on account ${line.account} has zero amount.`);
    }
    totalDebits += line.debit;
    totalCredits += line.credit;
  }
  if (totalDebits !== totalCredits) {
    errors.push(
      `Entry does not balance: Debits (${formatMoney(totalDebits)}) ≠ Credits (${formatMoney(totalCredits)}).`,
    );
  }
  return { valid: errors.length === 0, totalDebits, totalCredits, errors };
}

export interface SupportingEntryRef {
  entryId: string;
  date: string;
  description: string;
  sourceDocId?: string;
  /** Signed impact on this line item */
  impact: Cents;
}

export interface StatementLineItem {
  key: string;
  label: string;
  accountCode?: AccountCode;
  amount: Cents;
  /** For Balance Sheet: opening balance & period change */
  openingAmount?: Cents;
  periodChange?: Cents;
  isSubtotal?: boolean;
  isTotal?: boolean;
  formula: string;
  definition: string;
  whereElseItAppears: string;
  supportingEntries: SupportingEntryRef[];
}

export interface IncomeStatement {
  periodId: string;
  periodLabel: string;
  revenue: Cents;
  cogs: Cents;
  grossProfit: Cents;
  grossMarginPct: number | null;
  opexExcludingDaAndSbc: Cents;
  sbc: Cents;
  da: Cents;
  ebit: Cents;
  ebitda: Cents;
  interestExpense: Cents;
  ebt: Cents;
  taxExpense: Cents;
  netIncome: Cents;
  lines: StatementLineItem[];
}

export interface BalanceSheet {
  periodId: string;
  asOfLabel: string;
  totalCurrentAssets: Cents;
  totalNonCurrentAssets: Cents;
  totalAssets: Cents;
  totalCurrentLiabilities: Cents;
  totalNonCurrentLiabilities: Cents;
  totalLiabilities: Cents;
  totalEquity: Cents;
  totalLiabilitiesAndEquity: Cents;
  isBalanced: boolean;
  endingBalances: AccountBalances;
  lines: StatementLineItem[];
}

export interface CashFlowAdjustmentLine {
  key: string;
  label: string;
  accountCode?: AccountCode;
  amount: Cents;
  explanation: string;
  supportingEntries: SupportingEntryRef[];
}

export interface CashFlowStatement {
  periodId: string;
  periodLabel: string;
  netIncome: Cents;
  operatingAdjustments: CashFlowAdjustmentLine[];
  cfo: Cents;
  investingLines: CashFlowAdjustmentLine[];
  cfi: Cents;
  financingLines: CashFlowAdjustmentLine[];
  cff: Cents;
  nonCashDisclosures: { entryId: string; date: string; description: string; amount: Cents }[];
  openingCash: Cents;
  netChangeInCash: Cents;
  endingCash: Cents;
  reconcilesToBalanceSheet: boolean;
}

export interface PeriodFinancialStatements {
  periodId: string;
  periodLabel: string;
  openingBalances: AccountBalances;
  entries: JournalEntry[];
  incomeStatement: IncomeStatement;
  balanceSheet: BalanceSheet;
  cashFlowStatement: CashFlowStatement;
  /** Flat lookup map by line key for one-click drill-down inspection */
  lineIndex: Record<string, StatementLineItem>;
}

function getBal(balances: AccountBalances, code: AccountCode): Cents {
  return balances[code] ?? 0;
}

/** Signed change in an account's normal balance caused by a journal line */
function lineNormalDelta(code: AccountCode, debit: Cents, credit: Cents): Cents {
  const def = getAccount(code);
  return def.normalBalance === 'debit' ? debit - credit : credit - debit;
}

/** Classify explicit cash flow bucket for a journal entry containing a Cash (`1000`) line */
function classifyEntryCashFlow(entry: JournalEntry): CashFlowClassification {
  if (entry.cashFlowTag) return entry.cashFlowTag;
  const nonCashAccounts = entry.lines.filter((l) => l.account !== '1000').map((l) => l.account);
  if (nonCashAccounts.some((c) => c === '1500' || c === '1600' || c === '1700')) {
    return 'investing';
  }
  if (nonCashAccounts.some((c) => c === '2500' || c === '3000' || c === '3100' || c === '3300' || c === '3400')) {
    return 'financing';
  }
  return 'operating';
}

/** Compute all three linked U.S. GAAP financial statements from opening balances and dated journal entries */
export function buildPeriodStatements(params: {
  periodId: string;
  periodLabel: string;
  openingBalances: AccountBalances;
  entries: readonly JournalEntry[];
}): PeriodFinancialStatements {
  const { periodId, periodLabel, openingBalances, entries } = params;

  // Validate every journal entry strictly
  for (const entry of entries) {
    const check = validateJournalEntry(entry);
    if (!check.valid) {
      throw new Error(`Invalid journal entry "${entry.id}": ${check.errors.join(' ')}`);
    }
  }

  // Accumulate period deltas and supporting entry traces per account
  const periodDeltas: AccountBalances = {};
  const entriesByAccount = new Map<AccountCode, SupportingEntryRef[]>();

  for (const entry of entries) {
    if (entry.isNoEntry) continue;
    for (const line of entry.lines) {
      const delta = lineNormalDelta(line.account, line.debit, line.credit);
      periodDeltas[line.account] = (periodDeltas[line.account] ?? 0) + delta;
      const arr = entriesByAccount.get(line.account) ?? [];
      arr.push({
        entryId: entry.id,
        date: entry.date,
        description: entry.description,
        sourceDocId: entry.sourceDocId,
        impact: delta,
      });
      entriesByAccount.set(line.account, arr);
    }
  }

  const getDelta = (code: AccountCode): Cents => periodDeltas[code] ?? 0;
  const getRefs = (code: AccountCode): SupportingEntryRef[] => entriesByAccount.get(code) ?? [];

  // --- 1. INCOME STATEMENT ---
  const productRev = getDelta('4000');
  const serviceRev = getDelta('4100');
  const revenue = productRev + serviceRev;
  const cogs = getDelta('5000');
  const grossProfit = revenue - cogs;
  const grossMarginPct = revenue > 0 ? Math.round((grossProfit / revenue) * 1000) / 10 : null;

  const wages = getDelta('6000');
  const rentRepairs = getDelta('6100');
  const badDebt = getDelta('6400');
  const sbc = getDelta('6300');
  const da = getDelta('6200');
  const opexExcludingDaAndSbc = wages + rentRepairs + badDebt;
  const totalOpex = opexExcludingDaAndSbc + sbc + da;
  const ebit = grossProfit - totalOpex;
  const ebitda = ebit + da;
  const interestExpense = getDelta('7000');
  const ebt = ebit - interestExpense;
  const taxExpense = getDelta('8000');
  const netIncome = ebt - taxExpense;

  const isLines: StatementLineItem[] = [
    {
      key: 'is_revenue',
      label: 'Revenue',
      accountCode: '4000',
      amount: revenue,
      formula: 'Product Revenue + Service & Subscription Revenue',
      definition: 'Total revenue earned from goods and services delivered during the period (accrual basis).',
      whereElseItAppears: 'Flows into Net Income → Retained Earnings on Balance Sheet; uncollected revenue increases Accounts Receivable.',
      supportingEntries: [...getRefs('4000'), ...getRefs('4100')],
    },
    {
      key: 'is_cogs',
      label: 'Cost of Goods Sold',
      accountCode: '5000',
      amount: -cogs,
      formula: 'Cost of inventory delivered to customers during the period',
      definition: 'Direct inventory cost matched to the sales earned in this period.',
      whereElseItAppears: 'Leaves Inventory on Balance Sheet when goods are delivered.',
      supportingEntries: getRefs('5000').map((r) => ({ ...r, impact: -r.impact })),
    },
    {
      key: 'is_gross_profit',
      label: 'Gross Profit',
      amount: grossProfit,
      isSubtotal: true,
      formula: 'Revenue − Cost of Goods Sold',
      definition: 'Profit earned directly on product/service delivery before operating overhead.',
      whereElseItAppears: 'Gross Margin = Gross Profit ÷ Revenue.',
      supportingEntries: [...getRefs('4000'), ...getRefs('4100'), ...getRefs('5000').map((r) => ({ ...r, impact: -r.impact }))],
    },
  ];

  if (wages !== 0 || rentRepairs !== 0 || badDebt !== 0) {
    isLines.push({
      key: 'is_opex',
      label: 'Operating Expenses (SG&A)',
      amount: -opexExcludingDaAndSbc,
      formula: 'Salaries & Wages + Rent & Repairs + Bad Debt',
      definition: 'Day-to-day operating overhead incurred during the period.',
      whereElseItAppears: 'Unpaid portion sits in Accrued Expenses or Accounts Payable on Balance Sheet.',
      supportingEntries: [
        ...getRefs('6000'),
        ...getRefs('6100'),
        ...getRefs('6400'),
      ].map((r) => ({ ...r, impact: -r.impact })),
    });
  }
  if (sbc !== 0) {
    isLines.push({
      key: 'is_sbc',
      label: 'Stock-Based Compensation',
      accountCode: '6300',
      amount: -sbc,
      formula: 'Non-cash employee equity grant expense',
      definition: getAccount('6300').definition,
      whereElseItAppears: getAccount('6300').whereElseItAppears,
      supportingEntries: getRefs('6300').map((r) => ({ ...r, impact: -r.impact })),
    });
  }
  if (da !== 0) {
    isLines.push({
      key: 'is_da',
      label: 'Depreciation & Amortization',
      accountCode: '6200',
      amount: -da,
      formula: 'Non-cash allocation of PP&E / Intangibles over useful life',
      definition: getAccount('6200').definition,
      whereElseItAppears: getAccount('6200').whereElseItAppears,
      supportingEntries: getRefs('6200').map((r) => ({ ...r, impact: -r.impact })),
    });
  }

  isLines.push({
    key: 'is_ebit',
    label: 'Operating Income (EBIT)',
    amount: ebit,
    isSubtotal: true,
    formula: 'Gross Profit − Operating Expenses − SBC − D&A',
    definition: 'Core operating profit before interest and income taxes.',
    whereElseItAppears: 'Bridge to EBITDA: EBIT + D&A.',
    supportingEntries: [],
  });

  if (da !== 0) {
    isLines.push({
      key: 'is_ebitda',
      label: 'EBITDA (Memo)',
      amount: ebitda,
      isSubtotal: true,
      formula: 'Operating Income (EBIT) + Depreciation & Amortization',
      definition: 'Operating earnings before non-cash D&A (note: excludes CapEx and working capital!).',
      whereElseItAppears: 'Analysts compare EBITDA against CapEx and CFO to assess true cash generation.',
      supportingEntries: [],
    });
  }

  if (interestExpense !== 0) {
    isLines.push({
      key: 'is_interest',
      label: 'Interest Expense',
      accountCode: '7000',
      amount: -interestExpense,
      formula: 'Debt Principal × Interest Rate × Time',
      definition: getAccount('7000').definition,
      whereElseItAppears: getAccount('7000').whereElseItAppears,
      supportingEntries: getRefs('7000').map((r) => ({ ...r, impact: -r.impact })),
    });
  }

  if (taxExpense !== 0) {
    isLines.push({
      key: 'is_tax',
      label: 'Income Tax Expense',
      accountCode: '8000',
      amount: -taxExpense,
      formula: 'Pre-Tax Income × Effective Tax Rate',
      definition: getAccount('8000').definition,
      whereElseItAppears: getAccount('8000').whereElseItAppears,
      supportingEntries: getRefs('8000').map((r) => ({ ...r, impact: -r.impact })),
    });
  }

  isLines.push({
    key: 'is_net_income',
    label: 'Net Income',
    amount: netIncome,
    isTotal: true,
    formula: 'Revenue − COGS − Operating Expenses − Interest − Taxes',
    definition: 'Bottom-line accrual profit earned for owners during the period.',
    whereElseItAppears: 'Flows into Retained Earnings (Balance Sheet) AND is the starting line of Operating Cash Flow (Cash Flow Statement).',
    supportingEntries: [],
  });

  const incomeStatement: IncomeStatement = {
    periodId,
    periodLabel,
    revenue,
    cogs,
    grossProfit,
    grossMarginPct,
    opexExcludingDaAndSbc,
    sbc,
    da,
    ebit,
    ebitda,
    interestExpense,
    ebt,
    taxExpense,
    netIncome,
    lines: isLines,
  };

  // --- 2. BALANCE SHEET (Ending Balances) ---
  const endingBalances: AccountBalances = {};
  for (const acc of CHART_OF_ACCOUNTS) {
    if (acc.bsGroup === 'none') continue;
    if (acc.code === '3200') {
      // Retained Earnings = Opening RE + Net Income - Dividends Declared (+ any direct RE entries)
      const openRe = getBal(openingBalances, '3200');
      const divDeclared = getDelta('3400');
      const directRe = getDelta('3200');
      endingBalances['3200'] = openRe + netIncome - divDeclared + directRe;
    } else if (acc.code === '3400') {
      // Dividends closed into Retained Earnings at period end
      endingBalances['3400'] = 0;
    } else {
      endingBalances[acc.code] = getBal(openingBalances, acc.code) + getDelta(acc.code);
    }
  }

  const bsLines: StatementLineItem[] = [];
  const addBsAccount = (code: AccountCode, signMultiplier: 1 | -1 = 1) => {
    const def = getAccount(code);
    const open = getBal(openingBalances, code) * signMultiplier;
    const end = (endingBalances[code] ?? 0) * signMultiplier;
    const chg = end - open;
    if (open === 0 && end === 0 && chg === 0 && code !== '1000' && code !== '3200') {
      return;
    }
    bsLines.push({
      key: `bs_${code}`,
      label: def.name,
      accountCode: code,
      amount: end,
      openingAmount: open,
      periodChange: chg,
      formula:
        code === '3200'
          ? 'Opening Retained Earnings + Net Income − Dividends'
          : `Opening ${def.shortName} + Period Activity`,
      definition: def.definition,
      whereElseItAppears: def.whereElseItAppears,
      supportingEntries:
        code === '3200'
          ? [
              ...getRefs('3200'),
              ...(netIncome !== 0
                ? [{ entryId: 'close-ni', date: periodId, description: 'Period Net Income closed to Retained Earnings', impact: netIncome }]
                : []),
              ...getRefs('3400').map((r) => ({ ...r, impact: -r.impact })),
            ]
          : getRefs(code).map((r) => ({ ...r, impact: r.impact * signMultiplier })),
    });
  };

  // Current Assets
  addBsAccount('1000', 1);
  addBsAccount('1100', 1);
  addBsAccount('1150', -1);
  addBsAccount('1200', 1);
  addBsAccount('1300', 1);

  const totalCurrentAssets =
    (endingBalances['1000'] ?? 0) +
    (endingBalances['1100'] ?? 0) -
    (endingBalances['1150'] ?? 0) +
    (endingBalances['1200'] ?? 0) +
    (endingBalances['1300'] ?? 0);

  bsLines.push({
    key: 'bs_total_current_assets',
    label: 'Total Current Assets',
    amount: totalCurrentAssets,
    isSubtotal: true,
    formula: 'Cash + Net AR + Inventory + Prepaids',
    definition: 'Assets expected to turn into cash or be consumed within 12 months.',
    whereElseItAppears: 'Used in Current Ratio and Working Capital analysis.',
    supportingEntries: [],
  });

  // Non-Current Assets
  addBsAccount('1500', 1);
  addBsAccount('1550', -1);
  addBsAccount('1600', 1);
  addBsAccount('1700', 1);

  const totalNonCurrentAssets =
    (endingBalances['1500'] ?? 0) -
    (endingBalances['1550'] ?? 0) +
    (endingBalances['1600'] ?? 0) +
    (endingBalances['1700'] ?? 0);

  const totalAssets = totalCurrentAssets + totalNonCurrentAssets;
  bsLines.push({
    key: 'bs_total_assets',
    label: 'Total Assets',
    amount: totalAssets,
    isTotal: true,
    formula: 'Total Current Assets + Total Non-Current Assets',
    definition: 'Everything of economic value controlled by the business at period end.',
    whereElseItAppears: 'Must ALWAYS equal Total Liabilities + Total Equity.',
    supportingEntries: [],
  });

  // Current Liabilities
  addBsAccount('2000', 1);
  addBsAccount('2100', 1);
  addBsAccount('2200', 1);
  addBsAccount('2300', 1);
  const totalCurrentLiabilities =
    (endingBalances['2000'] ?? 0) +
    (endingBalances['2100'] ?? 0) +
    (endingBalances['2200'] ?? 0) +
    (endingBalances['2300'] ?? 0);

  // Non-Current Liabilities
  addBsAccount('2500', 1);
  const totalNonCurrentLiabilities = endingBalances['2500'] ?? 0;
  const totalLiabilities = totalCurrentLiabilities + totalNonCurrentLiabilities;

  bsLines.push({
    key: 'bs_total_liabilities',
    label: 'Total Liabilities',
    amount: totalLiabilities,
    isSubtotal: true,
    formula: 'Current Liabilities + Long-Term Debt',
    definition: 'Total financial and performance obligations owed to outside parties.',
    whereElseItAppears: 'Assets = Liabilities + Equity.',
    supportingEntries: [],
  });

  // Equity
  addBsAccount('3000', 1);
  addBsAccount('3100', 1);
  addBsAccount('3200', 1);
  addBsAccount('3300', -1);
  const totalEquity =
    (endingBalances['3000'] ?? 0) +
    (endingBalances['3100'] ?? 0) +
    (endingBalances['3200'] ?? 0) -
    (endingBalances['3300'] ?? 0);

  bsLines.push({
    key: 'bs_total_equity',
    label: 'Total Equity',
    amount: totalEquity,
    isSubtotal: true,
    formula: 'Paid-In Capital + APIC + Retained Earnings − Treasury Stock',
    definition: 'Owners’ residual claim on assets after all liabilities are satisfied.',
    whereElseItAppears: 'Grows with Net Income and stock issuances; shrinks with Dividends and buybacks.',
    supportingEntries: [],
  });

  const totalLiabilitiesAndEquity = totalLiabilities + totalEquity;
  const isBalanced = totalAssets === totalLiabilitiesAndEquity;
  bsLines.push({
    key: 'bs_total_l_and_e',
    label: 'Total Liabilities & Equity',
    amount: totalLiabilitiesAndEquity,
    isTotal: true,
    formula: 'Total Liabilities + Total Equity',
    definition: 'Total funding sources (creditors + owners) supporting Total Assets.',
    whereElseItAppears: 'Must ALWAYS equal Total Assets.',
    supportingEntries: [],
  });

  const balanceSheet: BalanceSheet = {
    periodId,
    asOfLabel: `End of ${periodLabel}`,
    totalCurrentAssets,
    totalNonCurrentAssets,
    totalAssets,
    totalCurrentLiabilities,
    totalNonCurrentLiabilities,
    totalLiabilities,
    totalEquity,
    totalLiabilitiesAndEquity,
    isBalanced,
    endingBalances,
    lines: bsLines,
  };

  // --- 3. STATEMENT OF CASH FLOWS (INDIRECT METHOD) ---
  // Track explicit Investing, Financing, and Non-Cash disclosures directly from dated entries
  const investingLines: CashFlowAdjustmentLine[] = [];
  const financingLines: CashFlowAdjustmentLine[] = [];
  const nonCashDisclosures: { entryId: string; date: string; description: string; amount: Cents }[] = [];

  for (const entry of entries) {
    if (entry.isNoEntry) continue;
    const cashDelta = entry.lines
      .filter((l) => l.account === '1000')
      .reduce((s, l) => s + (l.debit - l.credit), 0);

    if (cashDelta === 0) {
      // Detect non-cash investing/financing events (e.g., acquiring PP&E directly for a Note Payable)
      const hasLongTermInvest = entry.lines.some((l) => l.account === '1500' || l.account === '1600');
      const hasFin = entry.lines.some((l) => l.account === '2500' || l.account === '3000');
      if (entry.cashFlowTag === 'noncash' || (hasLongTermInvest && hasFin)) {
        const amt = entry.lines.reduce((s, l) => s + l.debit, 0);
        nonCashDisclosures.push({
          entryId: entry.id,
          date: entry.date,
          description: entry.description,
          amount: amt,
        });
      }
      continue;
    }

    const bucket = classifyEntryCashFlow(entry);
    if (bucket === 'investing') {
      investingLines.push({
        key: `cfi_${entry.id}`,
        label: entry.description,
        amount: cashDelta,
        explanation:
          cashDelta < 0
            ? `Cash outflow of ${formatMoney(Math.abs(cashDelta))} for long-term capital investment.`
            : `Cash inflow of ${formatMoney(cashDelta)} from investing activity.`,
        supportingEntries: [
          { entryId: entry.id, date: entry.date, description: entry.description, sourceDocId: entry.sourceDocId, impact: cashDelta },
        ],
      });
    } else if (bucket === 'financing') {
      financingLines.push({
        key: `cff_${entry.id}`,
        label: entry.description,
        amount: cashDelta,
        explanation:
          cashDelta > 0
            ? `Cash inflow of ${formatMoney(cashDelta)} from borrowing or equity capital.`
            : `Cash outflow of ${formatMoney(Math.abs(cashDelta))} for debt principal, dividends, or share buybacks.`,
        supportingEntries: [
          { entryId: entry.id, date: entry.date, description: entry.description, sourceDocId: entry.sourceDocId, impact: cashDelta },
        ],
      });
    }
  }

  // Operating Cash Flow indirect reconciliation:
  // Start with Net Income, add back non-cash expenses (D&A, SBC), adjust for working-capital changes!
  const operatingAdjustments: CashFlowAdjustmentLine[] = [];

  if (da !== 0) {
    operatingAdjustments.push({
      key: 'cfo_da',
      label: 'Depreciation & Amortization (non-cash)',
      accountCode: '6200',
      amount: da,
      explanation: `Added back ${formatMoney(da)} because depreciation reduced Net Income without spending any cash this period.`,
      supportingEntries: getRefs('6200'),
    });
  }
  if (sbc !== 0) {
    operatingAdjustments.push({
      key: 'cfo_sbc',
      label: 'Stock-Based Compensation (non-cash)',
      accountCode: '6300',
      amount: sbc,
      explanation: `Added back ${formatMoney(sbc)} because stock compensation reduced Net Income without a cash outflow.`,
      supportingEntries: getRefs('6300'),
    });
  }

  // Working capital asset changes: increase in asset = cash OUTFLOW (-delta), decrease = cash INFLOW (+delta)
  const addWcAsset = (code: AccountCode, friendlyName: string) => {
    const delta = getDelta(code);
    if (delta === 0) return;
    const cashImpact = -delta;
    const verb = delta > 0 ? 'Increase' : 'Decrease';
    operatingAdjustments.push({
      key: `cfo_wc_${code}`,
      label: `${verb} in ${friendlyName}`,
      accountCode: code,
      amount: cashImpact,
      explanation:
        delta > 0
          ? `${friendlyName} rose by ${formatMoney(delta)}, tying up cash (or reflecting revenue/cost not yet collected in cash) → subtract ${formatMoney(delta)}.`
          : `${friendlyName} fell by ${formatMoney(Math.abs(delta))}, releasing cash (or turning an existing asset into expense/cash) → add ${formatMoney(Math.abs(delta))}.`,
      supportingEntries: getRefs(code).map((r) => ({ ...r, impact: -r.impact })),
    });
  };

  // Contra-asset Allowance (credit normal): increase adds back (like Bad Debt Expense), decrease subtracts
  const allowDelta = getDelta('1150');
  if (allowDelta !== 0) {
    operatingAdjustments.push({
      key: 'cfo_wc_1150',
      label: allowDelta > 0 ? 'Increase in Allowance for Doubtful Accounts' : 'Decrease in Allowance for Doubtful Accounts',
      accountCode: '1150',
      amount: allowDelta,
      explanation: `Non-cash adjustment to Accounts Receivable allowance (${formatMoney(allowDelta)}).`,
      supportingEntries: getRefs('1150'),
    });
  }

  addWcAsset('1100', 'Accounts Receivable');
  addWcAsset('1200', 'Inventory');
  addWcAsset('1300', 'Prepaid Expenses');

  // Working capital liability changes: increase in liability = cash INFLOW (+delta), decrease = cash OUTFLOW (-delta)
  const addWcLiab = (code: AccountCode, friendlyName: string) => {
    const delta = getDelta(code);
    if (delta === 0) return;
    const verb = delta > 0 ? 'Increase' : 'Decrease';
    operatingAdjustments.push({
      key: `cfo_wc_${code}`,
      label: `${verb} in ${friendlyName}`,
      accountCode: code,
      amount: delta,
      explanation:
        delta > 0
          ? `${friendlyName} rose by ${formatMoney(delta)} (cash received upfront or expense not yet paid in cash) → add ${formatMoney(delta)}.`
          : `${friendlyName} fell by ${formatMoney(Math.abs(delta))} (obligation settled in cash or earned out) → subtract ${formatMoney(Math.abs(delta))}.`,
      supportingEntries: getRefs(code),
    });
  };

  addWcLiab('2000', 'Accounts Payable');
  addWcLiab('2100', 'Accrued Expenses');
  addWcLiab('2200', 'Deferred Revenue');
  addWcLiab('2300', 'Taxes Payable');

  const cfo = netIncome + operatingAdjustments.reduce((s, a) => s + a.amount, 0);
  const cfi = investingLines.reduce((s, a) => s + a.amount, 0);
  const cff = financingLines.reduce((s, a) => s + a.amount, 0);
  const openingCash = getBal(openingBalances, '1000');
  const netChangeInCash = cfo + cfi + cff;
  const endingCash = openingCash + netChangeInCash;
  const bsEndingCash = endingBalances['1000'] ?? 0;
  const reconcilesToBalanceSheet = endingCash === bsEndingCash;

  const cashFlowStatement: CashFlowStatement = {
    periodId,
    periodLabel,
    netIncome,
    operatingAdjustments,
    cfo,
    investingLines,
    cfi,
    financingLines,
    cff,
    nonCashDisclosures,
    openingCash,
    netChangeInCash,
    endingCash,
    reconcilesToBalanceSheet,
  };

  // Build lineIndex for click-any-number inspection
  const lineIndex: Record<string, StatementLineItem> = {};
  for (const l of isLines) lineIndex[l.key] = l;
  for (const l of bsLines) lineIndex[l.key] = l;
  lineIndex['cf_cfo'] = {
    key: 'cf_cfo',
    label: 'Cash Flow from Operations (CFO)',
    amount: cfo,
    isTotal: true,
    formula: 'Net Income + Non-Cash Expenses + Working Capital Changes',
    definition: 'Actual cash generated or used by the company’s core day-to-day operations.',
    whereElseItAppears: 'Combines with Investing & Financing Cash Flows to bridge Opening Cash to Balance Sheet Ending Cash.',
    supportingEntries: operatingAdjustments.flatMap((a) => a.supportingEntries),
  };
  lineIndex['cf_cfi'] = {
    key: 'cf_cfi',
    label: 'Cash Flow from Investing (CFI)',
    amount: cfi,
    isTotal: true,
    formula: 'Cash spent on CapEx / Intangibles + Cash from asset sales',
    definition: 'Cash used to acquire or sell long-term operating assets.',
    whereElseItAppears: 'CapEx adds to PP&E on Balance Sheet; Free Cash Flow ≈ CFO − CapEx.',
    supportingEntries: investingLines.flatMap((a) => a.supportingEntries),
  };
  lineIndex['cf_cff'] = {
    key: 'cf_cff',
    label: 'Cash Flow from Financing (CFF)',
    amount: cff,
    isTotal: true,
    formula: 'Debt Borrowed − Principal Repaid + Stock Issued − Dividends − Buybacks',
    definition: 'Cash raised from or returned to lenders and equity owners.',
    whereElseItAppears: 'Changes Long-Term Debt, Paid-In Capital, Retained Earnings, or Treasury Stock on Balance Sheet.',
    supportingEntries: financingLines.flatMap((a) => a.supportingEntries),
  };

  return {
    periodId,
    periodLabel,
    openingBalances: { ...openingBalances },
    entries: [...entries],
    incomeStatement,
    balanceSheet,
    cashFlowStatement,
    lineIndex,
  };
}

/** Roll closing Balance Sheet into exact next-period opening balances */
export function rollOpeningBalances(statements: PeriodFinancialStatements): AccountBalances {
  const next: AccountBalances = {};
  for (const [code, val] of Object.entries(statements.balanceSheet.endingBalances)) {
    if (val !== undefined && val !== 0) {
      next[code as AccountCode] = val;
    }
  }
  return next;
}

export interface StatementDiffItem {
  label: string;
  statement: 'Income Statement' | 'Balance Sheet' | 'Cash Flow';
  before: Cents;
  after: Cents;
  delta: Cents;
}

/** Compare two close versions (e.g., buggy v1 vs corrected v2) across key statement metrics */
export function compareStatementVersions(
  before: PeriodFinancialStatements,
  after: PeriodFinancialStatements,
): StatementDiffItem[] {
  const rows: Array<{
    label: string;
    statement: StatementDiffItem['statement'];
    before: Cents;
    after: Cents;
  }> = [
    { label: 'Revenue', statement: 'Income Statement', before: before.incomeStatement.revenue, after: after.incomeStatement.revenue },
    { label: 'Cost of Goods Sold', statement: 'Income Statement', before: before.incomeStatement.cogs, after: after.incomeStatement.cogs },
    { label: 'Gross Profit', statement: 'Income Statement', before: before.incomeStatement.grossProfit, after: after.incomeStatement.grossProfit },
    { label: 'Operating Income (EBIT)', statement: 'Income Statement', before: before.incomeStatement.ebit, after: after.incomeStatement.ebit },
    { label: 'Net Income', statement: 'Income Statement', before: before.incomeStatement.netIncome, after: after.incomeStatement.netIncome },
    { label: 'Ending Cash', statement: 'Balance Sheet', before: before.balanceSheet.endingBalances['1000'] ?? 0, after: after.balanceSheet.endingBalances['1000'] ?? 0 },
    { label: 'Accounts Receivable', statement: 'Balance Sheet', before: before.balanceSheet.endingBalances['1100'] ?? 0, after: after.balanceSheet.endingBalances['1100'] ?? 0 },
    { label: 'Inventory', statement: 'Balance Sheet', before: before.balanceSheet.endingBalances['1200'] ?? 0, after: after.balanceSheet.endingBalances['1200'] ?? 0 },
    { label: 'Total Assets', statement: 'Balance Sheet', before: before.balanceSheet.totalAssets, after: after.balanceSheet.totalAssets },
    { label: 'Total Liabilities', statement: 'Balance Sheet', before: before.balanceSheet.totalLiabilities, after: after.balanceSheet.totalLiabilities },
    { label: 'Total Equity', statement: 'Balance Sheet', before: before.balanceSheet.totalEquity, after: after.balanceSheet.totalEquity },
    { label: 'Cash Flow from Operations (CFO)', statement: 'Cash Flow', before: before.cashFlowStatement.cfo, after: after.cashFlowStatement.cfo },
    { label: 'Cash Flow from Investing (CFI)', statement: 'Cash Flow', before: before.cashFlowStatement.cfi, after: after.cashFlowStatement.cfi },
    { label: 'Cash Flow from Financing (CFF)', statement: 'Cash Flow', before: before.cashFlowStatement.cff, after: after.cashFlowStatement.cff },
  ];

  return rows.map((r) => ({ ...r, delta: r.after - r.before }));
}
