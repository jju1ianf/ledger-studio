import { CourseTopicId } from './guidedTransactions.js';
import { Cents, dollars, formatMoney } from './money.js';

export type AccountingDrillType =
  | 'statement_impact'
  | 'roll_forward'
  | 'cfo_reconcile'
  | 'cf_classify'
  | 'repair_entry'
  | 'interview_3stmt'
  | 'two_period_flag'
  | 'fifo_lifo'
  | 'leases_equity'
  | 'ratio_analysis';

export interface AccountingDrillMeta {
  id: AccountingDrillType;
  title: string;
  topic: CourseTopicId;
  description: string;
  estimatedMinutes: number;
}

export const ACCOUNTING_DRILL_TYPES: readonly AccountingDrillMeta[] = [
  {
    id: 'statement_impact',
    title: 'Predict 3-Statement Changes',
    topic: 'foundations',
    description: 'Enter exact dollar changes across Income Statement, Balance Sheet, and Cash Flow cells.',
    estimatedMinutes: 5,
  },
  {
    id: 'roll_forward',
    title: 'Roll-Forward Missing Number',
    topic: 'assets_wc',
    description: 'Solve for the missing figure in Receivables, Inventory, Debt, or Retained Earnings roll-forwards.',
    estimatedMinutes: 4,
  },
  {
    id: 'cfo_reconcile',
    title: 'Reconcile Net Income to CFO',
    topic: 'cash_flow',
    description: 'Build Operating Cash Flow from Net Income, non-cash add-backs, and working-capital signs.',
    estimatedMinutes: 5,
  },
  {
    id: 'cf_classify',
    title: 'Classify Cash Flows',
    topic: 'cash_flow',
    description: 'Classify events into Operating, Investing, Financing, or Non-Cash Disclosure under U.S. GAAP.',
    estimatedMinutes: 3,
  },
  {
    id: 'repair_entry',
    title: 'Find & Repair Balanced-But-Wrong Entries',
    topic: 'liabilities_equity',
    description: 'Spot entries that balance debits = credits yet misstate Revenue, Gross Profit, or Liabilities.',
    estimatedMinutes: 5,
  },
  {
    id: 'interview_3stmt',
    title: '3-Statement Interview Walkthrough',
    topic: 'income_statement',
    description: 'Walk through classic analyst questions (e.g., “Depreciation rises by $10”) with explicit tax assumptions.',
    estimatedMinutes: 5,
  },
  {
    id: 'two_period_flag',
    title: 'Spot Red Flags Across Two Periods',
    topic: 'analysis',
    description: 'Read two periods of compact numbers and flag which divergence warrants analyst investigation.',
    estimatedMinutes: 4,
  },
  {
    id: 'fifo_lifo',
    title: 'FIFO vs. LIFO & LIFO Reserve',
    topic: 'assets_wc',
    description: 'Compute LIFO vs. FIFO COGS, ending inventory, and convert LIFO inventory to FIFO via the LIFO reserve.',
    estimatedMinutes: 4,
  },
  {
    id: 'leases_equity',
    title: 'Leases, PP&E Disposals & Equity',
    topic: 'liabilities_equity',
    description: 'Practice ASC 842 Finance vs. Operating leases, Gain/Loss on asset sales, Goodwill, and Treasury Stock.',
    estimatedMinutes: 4,
  },
  {
    id: 'ratio_analysis',
    title: 'Working-Capital Days, CCC & DuPont ROE',
    topic: 'analysis',
    description: 'Calculate Cash Conversion Cycle (DIO + DSO − DPO), DuPont ROE, and interest coverage.',
    estimatedMinutes: 4,
  },
];

export interface StatementCellSpec {
  key: string;
  label: string;
  statement: 'Income Statement' | 'Balance Sheet' | 'Cash Flow';
  expectedCents: Cents;
}

export interface AccountingDrillQuestion {
  id: string;
  drillType: AccountingDrillType;
  topic: CourseTopicId;
  inputMode: 'statement_cells' | 'numeric_fill' | 'multiple_choice';
  title: string;
  prompt: string;
  assumptions: string;
  hint: string;
  /** Structured table/facts shown cleanly on screen */
  factRows?: { label: string; value: string; period2?: string }[];
  /** For statement_cells mode */
  cells?: StatementCellSpec[];
  /** For numeric_fill mode */
  numericLabel?: string;
  expectedCents?: Cents;
  /** For multiple_choice mode */
  options?: { id: string; label: string }[];
  correctOptionId?: string;
  explanation: string;
  mistakePatternTag: string;
}

export interface DrillGradeResult {
  status: 'correct' | 'partial' | 'incorrect';
  scoreFraction: number; // 0..1
  headline: string;
  details: string[];
  mistakePatternTag: string | null;
}

function hashStr(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickFrom<T>(seed: string, arr: readonly T[]): T {
  return arr[hashStr(seed) % arr.length];
}

/** Generate a fresh, verified accounting drill question */
export function generateAccountingDrill(
  drillType: AccountingDrillType,
  seed: string,
  focusMistakeTag?: string,
): AccountingDrillQuestion {
  switch (drillType) {
    case 'statement_impact': {
      const scenarios = [
        {
          price: 1200,
          cost: 700,
          cashPct: 0,
          tag: 'credit_sale_statement_impact',
          title: 'Credit Sale of Inventory',
          story: (p: number, c: number) =>
            `Delivered merchandise for $${p} on Net-30 credit. The goods cost $${c} from Inventory. Ignore taxes. Enter the signed dollar change for each line (use negative for decreases).`,
        },
        {
          price: 1000,
          cost: 600,
          cashPct: 50,
          tag: 'partial_cash_sale_impact',
          title: 'Half-Cash / Half-Credit Sale',
          story: (p: number, c: number) =>
            `Delivered merchandise for $${p}: customer paid $${p / 2} cash today and owes $${p / 2} next month. Goods cost $${c} from Inventory. Ignore taxes.`,
        },
      ];
      const sc = pickFrom(seed, scenarios);
      const rev = dollars(sc.price);
      const ni = dollars(sc.price - sc.cost);
      const cashCollected = dollars((sc.price * sc.cashPct) / 100);
      const arDelta = rev - cashCollected;
      const invDelta = -dollars(sc.cost);

      return {
        id: `d-impact-${seed}`,
        drillType,
        topic: 'foundations',
        inputMode: 'statement_cells',
        title: sc.title,
        prompt: sc.story(sc.price, sc.cost),
        assumptions: 'U.S. GAAP accrual basis. Ignore income taxes.',
        hint: 'Revenue & Net Income reflect full delivery; CFO equals actual cash collected today.',
        cells: [
          { key: 'ni', label: 'Net Income', statement: 'Income Statement', expectedCents: ni },
          { key: 'ar', label: 'Accounts Receivable', statement: 'Balance Sheet', expectedCents: arDelta },
          { key: 'inv', label: 'Inventory', statement: 'Balance Sheet', expectedCents: invDelta },
          { key: 'cfo', label: 'Cash Flow from Operations', statement: 'Cash Flow', expectedCents: cashCollected },
        ],
        explanation: `Revenue is ${formatMoney(rev)} minus COGS ${formatMoney(dollars(sc.cost))} = Net Income ${formatMoney(ni)}. AR rises ${formatMoney(arDelta)}, Inventory falls ${formatMoney(invDelta)}, and CFO equals the ${formatMoney(cashCollected)} cash received today.`,
        mistakePatternTag: sc.tag,
      };
    }

    case 'roll_forward': {
      const variants = [
        () => {
          const openAr = pickFrom(`${seed}-a`, [1200, 1800, 2400]);
          const creditSales = pickFrom(`${seed}-b`, [3500, 4200, 5000]);
          const endAr = pickFrom(`${seed}-c`, [1500, 2100, 2600]);
          const collections = openAr + creditSales - endAr;
          return {
            title: 'Accounts Receivable Roll-Forward',
            topic: 'assets_wc' as CourseTopicId,
            prompt: 'Solve for Cash Collected from Customers during the quarter (in dollars).',
            assumptions: 'All sales are on credit; zero bad-debt write-offs.',
            hint: 'Opening AR + Credit Sales − Cash Collections = Ending AR.',
            factRows: [
              { label: 'Opening Accounts Receivable', value: `$${openAr.toLocaleString()}` },
              { label: '+ Credit Sales During Period', value: `$${creditSales.toLocaleString()}` },
              { label: '− Cash Collected from Customers', value: '???' },
              { label: '= Ending Accounts Receivable', value: `$${endAr.toLocaleString()}` },
            ],
            numericLabel: 'Cash Collected ($)',
            expectedCents: dollars(collections),
            explanation: `Cash Collected = Opening AR ($${openAr}) + Credit Sales ($${creditSales}) − Ending AR ($${endAr}) = $${collections.toLocaleString()}.`,
            tag: 'ar_roll_forward_error',
          };
        },
        () => {
          const openInv = pickFrom(`${seed}-a`, [2000, 3000, 4000]);
          const purchases = pickFrom(`${seed}-b`, [5000, 6200, 7400]);
          const endInv = pickFrom(`${seed}-c`, [2600, 3400, 4100]);
          const cogs = openInv + purchases - endInv;
          return {
            title: 'Inventory → COGS Roll-Forward (BASE Formula)',
            topic: 'assets_wc' as CourseTopicId,
            prompt: 'Solve for Cost of Goods Sold (COGS) during the period (in dollars).',
            assumptions: 'No inventory write-downs.',
            hint: 'Beginning Inventory + Purchases − Ending Inventory = COGS.',
            factRows: [
              { label: 'Beginning Inventory', value: `$${openInv.toLocaleString()}` },
              { label: '+ Inventory Purchases', value: `$${purchases.toLocaleString()}` },
              { label: '− Cost of Goods Sold (COGS)', value: '???' },
              { label: '= Ending Inventory', value: `$${endInv.toLocaleString()}` },
            ],
            numericLabel: 'Cost of Goods Sold ($)',
            expectedCents: dollars(cogs),
            explanation: `COGS = Beginning Inventory ($${openInv}) + Purchases ($${purchases}) − Ending Inventory ($${endInv}) = $${cogs.toLocaleString()}.`,
            tag: 'inventory_roll_forward_error',
          };
        },
        () => {
          const openRe = pickFrom(`${seed}-a`, [8000, 12000, 15000]);
          const ni = pickFrom(`${seed}-b`, [2400, 3100, 4500]);
          const endRe = openRe + ni - pickFrom(`${seed}-c`, [600, 900, 1200]);
          const dividends = openRe + ni - endRe;
          return {
            title: 'Retained Earnings Roll-Forward',
            topic: 'liabilities_equity' as CourseTopicId,
            prompt: 'Solve for Dividends Declared during the year (in dollars).',
            assumptions: 'No other adjustments to Retained Earnings.',
            hint: 'Opening Retained Earnings + Net Income − Dividends = Ending Retained Earnings.',
            factRows: [
              { label: 'Opening Retained Earnings', value: `$${openRe.toLocaleString()}` },
              { label: '+ Net Income', value: `$${ni.toLocaleString()}` },
              { label: '− Dividends Declared', value: '???' },
              { label: '= Ending Retained Earnings', value: `$${endRe.toLocaleString()}` },
            ],
            numericLabel: 'Dividends Declared ($)',
            expectedCents: dollars(dividends),
            explanation: `Dividends = Opening RE ($${openRe}) + Net Income ($${ni}) − Ending RE ($${endRe}) = $${dividends.toLocaleString()}.`,
            tag: 'retained_earnings_roll_forward_error',
          };
        },
      ];
      const built = pickFrom(seed, variants)();
      return {
        id: `d-rf-${seed}`,
        drillType,
        topic: built.topic,
        inputMode: 'numeric_fill',
        title: built.title,
        prompt: built.prompt,
        assumptions: built.assumptions,
        hint: built.hint,
        factRows: built.factRows,
        numericLabel: built.numericLabel,
        expectedCents: built.expectedCents,
        explanation: built.explanation,
        mistakePatternTag: built.tag,
      };
    }

    case 'cfo_reconcile': {
      const ni = pickFrom(`${seed}-ni`, [500, 800, 1200]);
      const da = pickFrom(`${seed}-da`, [100, 200, 300]);
      const arInc = pickFrom(`${seed}-ar`, [300, 400, 600]);
      const invDec = pickFrom(`${seed}-inv`, [150, 250, 350]);
      const apInc = pickFrom(`${seed}-ap`, [100, 200, 250]);
      const cfo = ni + da - arInc + invDec + apInc;

      return {
        id: `d-cfo-${seed}`,
        drillType,
        topic: 'cash_flow',
        inputMode: 'numeric_fill',
        title: 'Indirect Operating Cash Flow Reconciliation',
        prompt: 'Compute Cash Flow from Operations (CFO) in dollars from the items below.',
        assumptions: 'All working capital accounts relate strictly to operations.',
        hint: 'Add non-cash D&A; SUBTRACT increases in operating assets (AR); ADD decreases in operating assets (Inventory) and increases in operating liabilities (AP).',
        factRows: [
          { label: 'Net Income', value: `$${ni}` },
          { label: 'Depreciation & Amortization (non-cash)', value: `$${da}` },
          { label: 'Accounts Receivable INCREASED by', value: `+$${arInc}` },
          { label: 'Inventory DECREASED by', value: `-$${invDec}` },
          { label: 'Accounts Payable INCREASED by', value: `+$${apInc}` },
        ],
        numericLabel: 'Cash Flow from Operations ($)',
        expectedCents: dollars(cfo),
        explanation: `CFO = $${ni} (NI) + $${da} (D&A) − $${arInc} (AR increase uses cash) + $${invDec} (Inventory decrease releases cash) + $${apInc} (AP increase preserves cash) = $${cfo}.`,
        mistakePatternTag: 'reversed_working_capital_sign',
      };
    }

    case 'cf_classify': {
      const items = [
        {
          prompt: 'Under U.S. GAAP, how is paying $600 of CASH INTEREST on a bank loan classified on the Cash Flow Statement?',
          options: [
            { id: 'operating', label: 'Operating Cash Flow (outflow)' },
            { id: 'financing', label: 'Financing Cash Flow (outflow)' },
            { id: 'investing', label: 'Investing Cash Flow (outflow)' },
            { id: 'noncash', label: 'Non-Cash Supplemental Disclosure' },
          ],
          correct: 'operating',
          hint: 'Under U.S. GAAP, interest paid is Operating — only debt PRINCIPAL repayment is Financing!',
          explanation: 'Under U.S. GAAP, cash interest paid is an Operating Cash Flow, whereas repaying loan principal is a Financing Cash Flow.',
          tag: 'principal_vs_interest_confusion',
        },
        {
          prompt: 'How is repaying $5,000 of bank loan PRINCIPAL classified on the Cash Flow Statement?',
          options: [
            { id: 'financing', label: 'Financing Cash Flow (outflow)' },
            { id: 'operating', label: 'Operating Cash Flow (outflow)' },
            { id: 'investing', label: 'Investing Cash Flow (outflow)' },
            { id: 'noncash', label: 'Non-Cash Supplemental Disclosure' },
          ],
          correct: 'financing',
          hint: 'Returning borrowed capital to lenders is a financing activity.',
          explanation: 'Debt principal repayments reduce Long-Term Debt and appear as a Financing Cash Outflow (never an Income Statement expense).',
          tag: 'principal_vs_interest_confusion',
        },
        {
          prompt: 'A company acquires $20,000 of testing equipment by signing a $20,000 seller note payable (zero cash changes hands today). How is this reported on the Cash Flow Statement?',
          options: [
            { id: 'noncash', label: 'Supplemental Non-Cash Investing & Financing Disclosure ($0 cash impact)' },
            { id: 'investing', label: 'Investing Cash Outflow of $20,000' },
            { id: 'operating', label: 'Operating Cash Outflow of $20,000' },
            { id: 'financing', label: 'Financing Cash Inflow of $20,000 only' },
          ],
          correct: 'noncash',
          hint: 'Did any actual cash enter or leave the bank account today?',
          explanation: 'Because zero cash moved today, it does NOT appear in CFO, CFI, or CFF — it is disclosed separately as a Non-Cash Investing & Financing transaction.',
          tag: 'noncash_classification_error',
        },
        {
          prompt: 'How is paying $10,000 cash to purchase new warehouse forklifts (CapEx) classified?',
          options: [
            { id: 'investing', label: 'Investing Cash Flow (outflow)' },
            { id: 'operating', label: 'Operating Cash Flow (outflow)' },
            { id: 'financing', label: 'Financing Cash Flow (outflow)' },
            { id: 'noncash', label: 'Non-Cash Supplemental Disclosure' },
          ],
          correct: 'investing',
          hint: 'Acquiring long-lived PP&E is a capital expenditure.',
          explanation: 'Purchases of PP&E (CapEx) are Cash Flows from Investing Activities.',
          tag: 'capex_classification_error',
        },
      ];
      const chosen =
        focusMistakeTag && items.some((i) => i.tag === focusMistakeTag)
          ? pickFrom(seed, items.filter((i) => i.tag === focusMistakeTag))
          : pickFrom(seed, items);

      return {
        id: `d-cls-${seed}`,
        drillType,
        topic: 'cash_flow',
        inputMode: 'multiple_choice',
        title: 'U.S. GAAP Cash Flow Classification',
        prompt: chosen.prompt,
        assumptions: 'U.S. GAAP cash flow classification rules.',
        hint: chosen.hint,
        options: chosen.options,
        correctOptionId: chosen.correct,
        explanation: chosen.explanation,
        mistakePatternTag: chosen.tag,
      };
    }

    case 'repair_entry': {
      const traps = [
        {
          title: 'Balanced-But-Wrong: Customer Deposit Booked as Revenue',
          prompt:
            'On March 25, a client paid $1,500 cash upfront for consulting work to be delivered in April. A junior bookkeeper recorded: Debit Cash $1,500 / Credit Service Revenue $1,500. The Balance Sheet balances! What is wrong and how do you repair it?',
          options: [
            {
              id: 'fix_deferred',
              label: 'March Revenue is overstated by $1,500; Credit Deferred Revenue instead of Service Revenue.',
            },
            {
              id: 'looks_fine',
              label: 'Nothing is wrong — Cash came in and the Balance Sheet balances.',
            },
            {
              id: 'fix_ar',
              label: 'Debit Accounts Receivable $1,500 and Credit Cash $1,500.',
            },
          ],
          correct: 'fix_deferred',
          hint: 'Has the consulting work been delivered yet in March?',
          explanation:
            'A balanced entry can still be economically wrong! Until the April work is performed, the $1,500 is a liability (Deferred Revenue), not earned March revenue.',
          tag: 'deposit_as_earned_revenue',
        },
        {
          title: 'Balanced-But-Wrong: Collecting Cash Recorded as New Revenue',
          prompt:
            'In January, a company sold laptops for $900 on credit (Debit AR $900 / Credit Revenue $900). In February, the customer paid $900 cash, and the bookkeeper entered: Debit Cash $900 / Credit Product Revenue $900. What happened?',
          options: [
            {
              id: 'fix_ar',
              label: 'Revenue was double-counted ($1,800 instead of $900) and AR stayed stuck at $900. Credit Accounts Receivable instead of Revenue.',
            },
            {
              id: 'fix_cogs',
              label: 'They forgot to record COGS a second time in February.',
            },
            {
              id: 'looks_fine',
              label: 'Correct — February collected cash so it earns revenue.',
            },
          ],
          correct: 'fix_ar',
          hint: 'Look at Accounts Receivable — did it go down to $0 when the customer paid?',
          explanation:
            'Collecting cash on an existing receivable swaps one asset (AR) for another (Cash): Debit Cash $900 / Credit Accounts Receivable $900. Zero new revenue!',
          tag: 'double_counted_revenue_on_collection',
        },
        {
          title: 'Balanced-But-Wrong: Expensing Inventory on Purchase',
          prompt:
            'On Jan 10, a retailer buys $2,000 of unsold laptops for cash and books: Debit COGS $2,000 / Credit Cash $2,000. None of the laptops sold in January. What is the exact impact?',
          options: [
            {
              id: 'fix_inv',
              label: 'January Gross Profit and Ending Inventory are both understated by $2,000. Debit Inventory instead of COGS.',
            },
            {
              id: 'fix_ap',
              label: 'Cash Flow from Operations is wrong by $2,000.',
            },
            {
              id: 'looks_fine',
              label: 'Correct — cash was spent so it is COGS.',
            },
          ],
          correct: 'fix_inv',
          hint: 'When does inventory cost move onto the Income Statement as COGS?',
          explanation:
            'Unsold laptops are an asset (Inventory). Expensing them early understates January Gross Profit and Inventory — and overstates Gross Profit in the month they actually sell.',
          tag: 'expensed_inventory_purchase',
        },
      ];
      const t =
        focusMistakeTag && traps.some((x) => x.tag === focusMistakeTag)
          ? pickFrom(seed, traps.filter((x) => x.tag === focusMistakeTag))
          : pickFrom(seed, traps);

      return {
        id: `d-rep-${seed}`,
        drillType,
        topic: 'liabilities_equity',
        inputMode: 'multiple_choice',
        title: t.title,
        prompt: t.prompt,
        assumptions: 'U.S. GAAP accrual accounting. Ignore taxes.',
        hint: t.hint,
        options: t.options,
        correctOptionId: t.correct,
        explanation: t.explanation,
        mistakePatternTag: t.tag,
      };
    }

    case 'interview_3stmt': {
      // Classic WSP / IB 3-statement interview walkthrough: Depreciation rises by $10 (or $20 / $40)
      const depr = pickFrom(`${seed}-d`, [10, 20, 40]);
      const taxRate = 25; // explicit 25% tax rate!
      const taxShield = (depr * taxRate) / 100; // e.g., $2.50 on $10, $5 on $20, $10 on $40
      const niDelta = -(depr - taxShield); // -$7.50 on $10
      const cfoDelta = niDelta + depr; // +$2.50 on $10!
      const ppeDelta = -depr;

      return {
        id: `d-int-${seed}`,
        drillType,
        topic: 'income_statement',
        inputMode: 'statement_cells',
        title: `3-Statement Interview Walk: Depreciation Rises by $${depr}`,
        prompt: `Walk through all three financial statements when Depreciation Expense increases by $${depr}. Enter the exact signed dollar impact on each line below.`,
        assumptions: `Tax rate is ${taxRate}%. Assume book depreciation equals tax depreciation, so the $${taxShield} tax reduction lowers CASH taxes paid in the current period.`,
        hint: `EBIT drops by $${depr}, taxes drop by $${taxShield}, so Net Income drops by $${depr - taxShield}. On CFO, add back non-cash depreciation (+$${depr}) so Cash rises by the $${taxShield} tax shield!`,
        cells: [
          { key: 'ni', label: 'Net Income', statement: 'Income Statement', expectedCents: dollars(niDelta) },
          { key: 'cfo', label: 'Cash Flow from Operations (Cash)', statement: 'Cash Flow', expectedCents: dollars(cfoDelta) },
          { key: 'ppe', label: 'Net PP&E', statement: 'Balance Sheet', expectedCents: dollars(ppeDelta) },
          { key: 're', label: 'Retained Earnings (Equity)', statement: 'Balance Sheet', expectedCents: dollars(niDelta) },
        ],
        explanation: `Income Statement: Pre-tax income falls -$${depr}, tax expense falls -$${taxShield} (25% tax shield), so Net Income falls -$${depr - taxShield}. Cash Flow: Start with -$${depr - taxShield} Net Income and add back +$${depr} non-cash Depreciation → CFO & Cash RISE by +$${taxShield}! Balance Sheet check: Assets = Cash (+$${taxShield}) + Net PP&E (-$${depr}) = -$${depr - taxShield}, matching Retained Earnings (-$${depr - taxShield}).`,
        mistakePatternTag: 'missing_tax_shield_in_cfo',
      };
    }

    case 'two_period_flag': {
      return {
        id: `d-flag-${seed}`,
        drillType,
        topic: 'analysis',
        inputMode: 'multiple_choice',
        title: 'Two-Period Diagnostic Check',
        prompt: 'Inspect Year 1 vs. Year 2 below. Which divergence most urgently requires analyst investigation?',
        assumptions: 'Same accounting policies in both years.',
        hint: 'Compare profit growth against Cash Flow from Operations and Accounts Receivable growth.',
        factRows: [
          { label: 'Revenue', value: '$100M (Y1)', period2: '$120M (Y2 · +20%)' },
          { label: 'Net Income', value: '$12M (Y1)', period2: '$16M (Y2 · +33%)' },
          { label: 'Ending Accounts Receivable', value: '$15M (Y1)', period2: '$34M (Y2 · +127%)' },
          { label: 'Cash Flow from Operations', value: '$14M (Y1)', period2: '$4M (Y2 · −71%)' },
        ],
        options: [
          {
            id: 'ar_cfo_flag',
            label: 'AR surged +127% (far faster than +20% revenue) while CFO collapsed −71% despite rising Net Income — investigate collection quality & revenue timing.',
          },
          {
            id: 'rev_flag',
            label: 'Revenue grew 20%, which is always suspicious.',
          },
          {
            id: 'no_flag',
            label: 'No concern — Net Income rose 33%, so the business is performing strongly.',
          },
        ],
        correctOptionId: 'ar_cfo_flag',
        explanation:
          'When Accounts Receivable grows 6× faster than Revenue and drags CFO down by 71%, an analyst must inspect the AR aging schedule, payment terms, and Q4 shipment timing to separate healthy late-quarter demand from channel stuffing or deteriorating credit quality.',
        mistakePatternTag: 'missed_cash_conversion_divergence',
      };
    }

    case 'fifo_lifo': {
      const variants = [
        () => {
          const lifoInv = pickFrom(`${seed}-l`, [4200, 5600, 6800]);
          const reserve = pickFrom(`${seed}-r`, [800, 1200, 1500]);
          const fifoInv = lifoInv + reserve;
          return {
            inputMode: 'numeric_fill' as const,
            title: 'LIFO Reserve Conversion to FIFO Inventory',
            prompt: 'Convert the company’s reported LIFO Ending Inventory into equivalent FIFO Ending Inventory (in dollars) for a peer comp.',
            assumptions: 'Footnote discloses a positive LIFO Reserve during rising prices.',
            hint: 'FIFO Inventory = LIFO Inventory + LIFO Reserve.',
            factRows: [
              { label: 'Reported Ending Inventory (LIFO)', value: `$${lifoInv.toLocaleString()}` },
              { label: 'Disclosed LIFO Reserve (Footnote)', value: `$${reserve.toLocaleString()}` },
            ],
            numericLabel: 'Equivalent FIFO Inventory ($)',
            expectedCents: dollars(fifoInv),
            explanation: `FIFO Inventory = LIFO Inventory ($${lifoInv.toLocaleString()}) + LIFO Reserve ($${reserve.toLocaleString()}) = $${fifoInv.toLocaleString()}.`,
            tag: 'fifo_lifo_direction_error',
          };
        },
        () => {
          const oldCost = pickFrom(`${seed}-o`, [10, 12, 15]);
          const newCost = oldCost + 4;
          const units = 100;
          const lifoCogs = units * newCost;
          return {
            inputMode: 'numeric_fill' as const,
            title: 'LIFO COGS in Rising Prices',
            prompt: `A retailer buys 100 units at $${oldCost} in January, then buys 100 more units at $${newCost} in February. It sells 100 units in March. Under LIFO, what is Cost of Goods Sold (in dollars)?`,
            assumptions: 'Periodic LIFO costing.',
            hint: 'LIFO = Last In, First Out — expense the newest (February) purchase layer first!',
            factRows: [
              { label: 'Jan Purchase Layer (Oldest)', value: `100 units @ $${oldCost} = $${(100 * oldCost).toLocaleString()}` },
              { label: 'Feb Purchase Layer (Newest)', value: `100 units @ $${newCost} = $${(100 * newCost).toLocaleString()}` },
              { label: 'March Units Sold', value: '100 units' },
            ],
            numericLabel: 'LIFO COGS ($)',
            expectedCents: dollars(lifoCogs),
            explanation: `Under LIFO (Last In, First Out), the 100 sold units come from the newest $${newCost} layer → COGS = 100 × $${newCost} = $${lifoCogs.toLocaleString()}.`,
            tag: 'fifo_lifo_direction_error',
          };
        },
      ];
      const v = pickFrom(seed, variants)();
      return {
        id: `d-lifo-${seed}`,
        drillType,
        topic: 'assets_wc',
        inputMode: v.inputMode,
        title: v.title,
        prompt: v.prompt,
        assumptions: v.assumptions,
        hint: v.hint,
        factRows: v.factRows,
        numericLabel: v.numericLabel,
        expectedCents: v.expectedCents,
        explanation: v.explanation,
        mistakePatternTag: v.tag,
      };
    }

    case 'leases_equity': {
      const items = [
        {
          title: 'ASC 842: Finance Lease vs. Operating Lease EBITDA',
          prompt:
            'Two identical airlines lease identical jets with identical cash payments. Airline A classifies them as Finance Leases; Airline B classifies them as Operating Leases. Which airline reports HIGHER EBITDA?',
          options: [
            { id: 'airline_a', label: 'Airline A (Finance Lease) — because Amortization & Interest sit below EBITDA, whereas Operating Lease rent sits inside OpEx.' },
            { id: 'airline_b', label: 'Airline B (Operating Lease) — because Operating Leases stay off the Income Statement.' },
            { id: 'same', label: 'Identical EBITDA — both appear on the Balance Sheet under ASC 842.' },
          ],
          correct: 'airline_a',
          hint: 'Think about where Operating Lease rent sits (OpEx, above EBITDA) vs. Finance Lease Depreciation & Interest (below EBITDA).',
          explanation:
            'Under ASC 842, both leases sit on the Balance Sheet, but Finance Leases split expense into Depreciation + Interest (below EBITDA), lifting reported EBITDA compared to an Operating Lease.',
          tag: 'lease_classification_error',
        },
        {
          title: 'PP&E Sale: Gain/Loss & Cash Flow Statement',
          prompt:
            'A company sells machinery (Original Cost $50k, Accumulated Depreciation $35k) for $20k cash. How does this hit the Income Statement and Cash Flow Statement?',
          options: [
            { id: 'gain_5k', label: '$5k Gain on Sale on I/S; $20k Investing inflow (CFI); subtract −$5k non-cash Gain out of CFO.' },
            { id: 'loss_30k', label: '$30k Loss on Sale ($20k − $50k original cost); $20k Operating inflow.' },
            { id: 'gain_20k', label: '$20k Gain on Sale; $20k CFO inflow.' },
          ],
          correct: 'gain_5k',
          hint: 'First compute Net Book Value = Original Cost − Accumulated Depreciation ($50k − $35k = $15k).',
          explanation:
            'Net Book Value is $15k, so selling for $20k creates a $5k Gain on Sale. The full $20k cash received is Investing (CFI), so you back out −$5k from CFO so it is not double-counted.',
          tag: 'ppe_disposal_nbv_error',
        },
        {
          title: 'Share Buybacks (Treasury Stock)',
          prompt:
            'A company repurchases $150M of its own common stock for cash. What is the immediate impact on Total Equity, Cash, and Net Income?',
          options: [
            { id: 'treasury', label: 'Cash −$150M (CFF), Total Equity −$150M (via Treasury Stock contra-equity), Net Income $0.' },
            { id: 'expense', label: 'Cash −$150M (CFO), Net Income −$150M.' },
            { id: 'asset', label: 'Cash −$150M, Treasury Stock Asset +$150M, Total Equity unchanged.' },
          ],
          correct: 'treasury',
          hint: 'A company cannot own itself as an asset or generate profit/loss trading its own shares.',
          explanation:
            'Repurchased shares go into Treasury Stock (a contra-equity account), reducing both Cash and Total Shareholders’ Equity by $150M with zero impact on Net Income.',
          tag: 'treasury_stock_error',
        },
      ];
      const chosen = pickFrom(seed, items);
      return {
        id: `d-le-${seed}`,
        drillType,
        topic: 'liabilities_equity',
        inputMode: 'multiple_choice',
        title: chosen.title,
        prompt: chosen.prompt,
        assumptions: 'U.S. GAAP (ASC 842 for leases). Ignore taxes.',
        hint: chosen.hint,
        options: chosen.options,
        correctOptionId: chosen.correct,
        explanation: chosen.explanation,
        mistakePatternTag: chosen.tag,
      };
    }

    case 'ratio_analysis': {
      const dio = pickFrom(`${seed}-dio`, [45, 55, 65]);
      const dso = pickFrom(`${seed}-dso`, [30, 40, 50]);
      const dpo = pickFrom(`${seed}-dpo`, [25, 35, 45]);
      const ccc = dio + dso - dpo;
      return {
        id: `d-rat-${seed}`,
        drillType,
        topic: 'analysis',
        inputMode: 'numeric_fill',
        title: 'Cash Conversion Cycle (Working-Capital Days)',
        prompt: 'Compute the company’s Cash Conversion Cycle (CCC) in days from the activity ratios below (enter whole number of days).',
        assumptions: '365-day year. Standard working-capital definitions.',
        hint: 'CCC = DIO + DSO − DPO (subtract Payable Days because supplier credit reduces cash tied up!).',
        factRows: [
          { label: 'Days Inventory Outstanding (DIO)', value: `${dio} days` },
          { label: 'Days Sales Outstanding (DSO)', value: `${dso} days` },
          { label: 'Days Payable Outstanding (DPO)', value: `${dpo} days` },
        ],
        numericLabel: 'Cash Conversion Cycle (Days)',
        expectedCents: dollars(ccc),
        explanation: `CCC = DIO (${dio}) + DSO (${dso}) − DPO (${dpo}) = ${ccc} days of cash tied up in working capital.`,
        mistakePatternTag: 'ccc_formula_error',
      };
    }
  }
}

/** Grade a drill answer with explicit partial credit for statement-cell questions */
export function gradeAccountingDrill(
  question: AccountingDrillQuestion,
  submission: {
    selectedOptionId?: string;
    numericCents?: Cents | null;
    cellCents?: Record<string, Cents | null>;
  },
): DrillGradeResult {
  if (question.inputMode === 'multiple_choice') {
    const ok = submission.selectedOptionId === question.correctOptionId;
    return {
      status: ok ? 'correct' : 'incorrect',
      scoreFraction: ok ? 1 : 0,
      headline: ok ? 'Correct!' : 'Not quite — check the accounting mechanics.',
      details: [question.explanation],
      mistakePatternTag: ok ? null : question.mistakePatternTag,
    };
  }

  if (question.inputMode === 'numeric_fill') {
    const expected = question.expectedCents ?? 0;
    const got = submission.numericCents;
    if (got === null || got === undefined) {
      return {
        status: 'incorrect',
        scoreFraction: 0,
        headline: 'Please enter a dollar number.',
        details: [question.hint],
        mistakePatternTag: question.mistakePatternTag,
      };
    }
    if (got === expected) {
      return {
        status: 'correct',
        scoreFraction: 1,
        headline: `Exact match (${formatMoney(expected)})!`,
        details: [question.explanation],
        mistakePatternTag: null,
      };
    }
    // Partial credit if exact magnitude right but sign reversed!
    if (Math.abs(got) === Math.abs(expected) && expected !== 0) {
      return {
        status: 'partial',
        scoreFraction: 0.5,
        headline: `Partial credit: right magnitude (${formatMoney(Math.abs(expected))}), reversed sign!`,
        details: [question.explanation],
        mistakePatternTag: question.mistakePatternTag,
      };
    }
    return {
      status: 'incorrect',
      scoreFraction: 0,
      headline: `You entered ${formatMoney(got)}; exact figure is ${formatMoney(expected)}.`,
      details: [question.explanation],
      mistakePatternTag: question.mistakePatternTag,
    };
  }

  // statement_cells mode with granular partial credit!
  const cells = question.cells ?? [];
  const gotMap = submission.cellCents ?? {};
  let earned = 0;
  const details: string[] = [];

  for (const c of cells) {
    const got = gotMap[c.key];
    if (got === c.expectedCents) {
      earned += 1;
      details.push(`✓ ${c.label}: ${formatMoney(c.expectedCents)} (exact)`);
    } else if (
      got !== null &&
      got !== undefined &&
      c.expectedCents !== 0 &&
      Math.abs(got) === Math.abs(c.expectedCents)
    ) {
      earned += 0.5;
      details.push(
        `◐ ${c.label}: right amount (${formatMoney(Math.abs(c.expectedCents))}) but sign reversed — expected ${formatMoney(c.expectedCents)}.`,
      );
    } else if (
      got !== null &&
      got !== undefined &&
      Math.sign(got) === Math.sign(c.expectedCents) &&
      c.expectedCents !== 0
    ) {
      earned += 0.35;
      details.push(
        `◐ ${c.label}: right direction (${got > 0 ? 'increase' : 'decrease'}), wrong amount — you put ${formatMoney(got)}, expected ${formatMoney(c.expectedCents)}.`,
      );
    } else {
      details.push(
        `✗ ${c.label}: you put ${got === null || got === undefined ? '(blank)' : formatMoney(got)}, expected ${formatMoney(c.expectedCents)}.`,
      );
    }
  }

  const frac = cells.length > 0 ? Math.round((earned / cells.length) * 100) / 100 : 0;
  const status: DrillGradeResult['status'] =
    frac === 1 ? 'correct' : frac >= 0.35 ? 'partial' : 'incorrect';
  details.push(question.explanation);

  return {
    status,
    scoreFraction: frac,
    headline:
      status === 'correct'
        ? 'All statement lines exact!'
        : status === 'partial'
          ? `Partial credit (${Math.round(frac * 100)}%) — some lines or directions were right!`
          : 'Review the line-by-line three-statement links below.',
    details,
    mistakePatternTag: status === 'correct' ? null : question.mistakePatternTag,
  };
}

export interface AccountingMistakePattern {
  tag: string;
  title: string;
  count: number;
  recommendedDrill: AccountingDrillType;
  topic: CourseTopicId;
  summary: string;
}

const MISTAKE_META: Record<
  string,
  { title: string; drill: AccountingDrillType; topic: CourseTopicId; explain: (n: number) => string }
> = {
  double_counted_revenue_on_collection: {
    title: 'Recording Revenue Twice on Cash Collection',
    drill: 'repair_entry',
    topic: 'foundations',
    explain: (n) => `You recorded new revenue on cash collection ${n} time${n === 1 ? '' : 's'} — collecting AR only swaps AR for Cash.`,
  },
  expensed_inventory_purchase: {
    title: 'Expensing Inventory Before Sale',
    drill: 'repair_entry',
    topic: 'assets_wc',
    explain: (n) => `You expensed inventory on purchase ${n} time${n === 1 ? '' : 's'} — unsold goods belong in Inventory until delivered.`,
  },
  deposit_as_earned_revenue: {
    title: 'Booking Customer Deposits as Immediate Revenue',
    drill: 'repair_entry',
    topic: 'liabilities_equity',
    explain: (n) => `You recognized upfront customer cash as revenue ${n} time${n === 1 ? '' : 's'} — credit Deferred Revenue until delivered.`,
  },
  reversed_working_capital_sign: {
    title: 'Reversing a Working-Capital Sign on CFO',
    drill: 'cfo_reconcile',
    topic: 'cash_flow',
    explain: (n) => `You missed ${n} working-capital cash flow sign${n === 1 ? '' : 's'} (asset increases subtract cash; liability increases add cash).`,
  },
  principal_vs_interest_confusion: {
    title: 'Confusing Principal Repayment with Interest Expense',
    drill: 'cf_classify',
    topic: 'cash_flow',
    explain: (n) => `You mixed up principal vs. interest ${n} time${n === 1 ? '' : 's'} (under U.S. GAAP: interest = Operating, principal = Financing).`,
  },
  missing_tax_shield_in_cfo: {
    title: 'Missing the Depreciation Tax Shield in CFO',
    drill: 'interview_3stmt',
    topic: 'income_statement',
    explain: (n) => `You missed the 3-statement D&A tax shield ${n} time${n === 1 ? '' : 's'} — non-cash D&A reduces taxes and lifts Cash by D&A × Tax Rate.`,
  },
};

export function summarizeAccountingMistakes(
  mistakes: readonly { patternTag: string }[],
): AccountingMistakePattern[] {
  const counts = new Map<string, number>();
  for (const m of mistakes) {
    if (!m.patternTag) continue;
    counts.set(m.patternTag, (counts.get(m.patternTag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([tag, count]) => {
      const meta = MISTAKE_META[tag];
      return {
        tag,
        title: meta?.title ?? tag.replace(/_/g, ' '),
        count,
        recommendedDrill: meta?.drill ?? 'statement_impact',
        topic: meta?.topic ?? 'foundations',
        summary: meta
          ? meta.explain(count)
          : `Occurred ${count} time${count === 1 ? '' : 's'} in your saved practice history.`,
      };
    })
    .sort((a, b) => b.count - a.count);
}
