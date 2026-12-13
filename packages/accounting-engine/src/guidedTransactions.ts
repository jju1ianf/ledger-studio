import { AccountCode } from './accounts.js';
import {
  AccountBalances,
  JournalEntry,
  PeriodFinancialStatements,
  buildPeriodStatements,
} from './ledger.js';
import { dollars } from './money.js';

export type CourseTopicId =
  | 'foundations'
  | 'income_statement'
  | 'assets_wc'
  | 'liabilities_equity'
  | 'cash_flow'
  | 'analysis';

export interface GuidedTransactionExercise {
  id: string;
  topic: CourseTopicId;
  title: string;
  eventDate: string;
  story: string;
  assumptions: string;
  /** Step 1: Plain-English economic event question before debits/credits */
  economicQuestion: string;
  economicOptions: { id: string; label: string; isCorrect: boolean; feedback: string }[];
  /** Step 2 & 3: Affected accounts & exact canonical journal entry (or isNoEntry!) */
  isNoEntry: boolean;
  noEntryExplanation?: string;
  openingBalances: AccountBalances;
  canonicalEntries: JournalEntry[];
  /** Affected account codes to select in Step 2 */
  expectedAccounts: AccountCode[];
  /** Step 4: Expected 3-statement deltas in cents */
  expectedNetIncomeDelta: number;
  expectedCfoDelta: number;
  expectedCashDelta: number;
  plainSummary: string;
}

export interface PairedContrastExercise {
  id: string;
  topic: CourseTopicId;
  title: string;
  whatChanged: string;
  scenarioA: {
    label: string;
    story: string;
    openingBalances: AccountBalances;
    entries: JournalEntry[];
  };
  scenarioB: {
    label: string;
    story: string;
    openingBalances: AccountBalances;
    entries: JournalEntry[];
  };
  question: string;
  options: { id: string; label: string; isCorrect: boolean; feedback: string }[];
  keyTakeaway: string;
}

const BASE_OPENING: AccountBalances = {
  '1000': dollars(15000),
  '1200': dollars(3000),
  '3000': dollars(18000),
};

export const GUIDED_TRANSACTIONS: readonly GuidedTransactionExercise[] = [
  {
    id: 'gt_inventory_credit',
    topic: 'assets_wc',
    title: 'Buy Laptops From Supplier on Credit',
    eventDate: '2026-02-03',
    story:
      'Northstar Refurb Co. receives 3 refurbished laptops from a wholesaler for $1,800 total. Payment is due in 30 days (no cash leaves today).',
    assumptions: 'Ignore taxes. Laptops are held for resale to customers.',
    economicQuestion: 'Before thinking about debits or credits, what happened economically today?',
    economicOptions: [
      {
        id: 'asset_and_liab',
        label: 'Received $1,800 of Inventory (an asset) and came to owe $1,800 to the supplier (a liability). No expense yet.',
        isCorrect: true,
        feedback: 'Exactly! Buying inventory exchanges or creates a future obligation for an asset on the shelf — it only becomes COGS when sold to a customer.',
      },
      {
        id: 'expense_now',
        label: 'Incurred $1,800 of Cost of Goods Sold expense immediately.',
        isCorrect: false,
        feedback: 'Watch out — the laptops are still sitting on the shelf unsold! Expensing inventory on purchase understates current profit and overstates profit next month.',
      },
    ],
    isNoEntry: false,
    openingBalances: BASE_OPENING,
    canonicalEntries: [
      {
        id: 'gt-inv-1',
        date: '2026-02-03',
        periodId: '2026-02',
        description: 'Purchased 3 laptops on Net-30 supplier credit',
        lines: [
          { account: '1200', debit: dollars(1800), credit: 0 },
          { account: '2000', debit: 0, credit: dollars(1800) },
        ],
      },
    ],
    expectedAccounts: ['1200', '2000'],
    expectedNetIncomeDelta: 0,
    expectedCfoDelta: 0,
    expectedCashDelta: 0,
    plainSummary: 'Debit Inventory $1,800; Credit Accounts Payable $1,800. Zero effect on Net Income or Cash today.',
  },
  {
    id: 'gt_customer_deposit',
    topic: 'liabilities_equity',
    title: 'Collect Upfront Annual Maintenance Cash',
    eventDate: '2026-02-10',
    story:
      'A local design firm pays $1,200 cash upfront for a 12-month laptop maintenance contract starting next month. Zero service has been performed today.',
    assumptions: 'Ignore taxes. Service begins next month.',
    economicQuestion: 'What did the business receive and come to owe today?',
    economicOptions: [
      {
        id: 'cash_and_deferred',
        label: 'Received $1,200 Cash and took on a $1,200 obligation to deliver future service (Deferred Revenue).',
        isCorrect: true,
        feedback: 'Spot on! Cash goes up and CFO goes up by $1,200, yet Revenue is $0 today because the service has not been delivered yet.',
      },
      {
        id: 'earned_revenue',
        label: 'Earned $1,200 of Service Revenue immediately because cash hit the bank.',
        isCorrect: false,
        feedback: 'Careful — that balances the books (Debit Cash, Credit Revenue), yet it violates U.S. GAAP accrual accounting! Until you perform the service, you owe the customer the work (Deferred Revenue).',
      },
    ],
    isNoEntry: false,
    openingBalances: BASE_OPENING,
    canonicalEntries: [
      {
        id: 'gt-def-1',
        date: '2026-02-10',
        periodId: '2026-02',
        description: 'Collected $1,200 upfront for 12-month maintenance contract',
        cashFlowTag: 'operating',
        lines: [
          { account: '1000', debit: dollars(1200), credit: 0 },
          { account: '2200', debit: 0, credit: dollars(1200) },
        ],
      },
    ],
    expectedAccounts: ['1000', '2200'],
    expectedNetIncomeDelta: 0,
    expectedCfoDelta: dollars(1200),
    expectedCashDelta: dollars(1200),
    plainSummary: 'Debit Cash $1,200; Credit Deferred Revenue $1,200. CFO rises +$1,200; Net Income is $0 today.',
  },
  {
    id: 'gt_accrued_wages',
    topic: 'liabilities_equity',
    title: 'Month-End Unpaid Employee Wages',
    eventDate: '2026-02-28',
    story:
      'A technician worked the final week of February and earned $800, but payday is March 5. No cash has been paid yet.',
    assumptions: 'Ignore payroll taxes.',
    economicQuestion: 'What happened economically by February 28?',
    economicOptions: [
      {
        id: 'expense_and_accrued',
        label: 'The business incurred $800 of Wages Expense in February and owes $800 (Accrued Expenses) until payday.',
        isCorrect: true,
        feedback: 'Correct! Matching the labor cost to February reduces Net Income by $800 while CFO stays $0 because the +$800 Accrued Expenses working-capital increase offsets Net Income.',
      },
      {
        id: 'wait_until_march',
        label: 'Nothing to record until cash leaves the bank on March 5.',
        isCorrect: false,
        feedback: 'Waiting until March would overstate February profit and understate February liabilities!',
      },
    ],
    isNoEntry: false,
    openingBalances: BASE_OPENING,
    canonicalEntries: [
      {
        id: 'gt-wages-1',
        date: '2026-02-28',
        periodId: '2026-02',
        description: 'Accrued final week of February technician wages payable March 5',
        isAdjustment: true,
        lines: [
          { account: '6000', debit: dollars(800), credit: 0 },
          { account: '2100', debit: 0, credit: dollars(800) },
        ],
      },
    ],
    expectedAccounts: ['6000', '2100'],
    expectedNetIncomeDelta: -dollars(800),
    expectedCfoDelta: 0,
    expectedCashDelta: 0,
    plainSummary: 'Debit Salaries & Wages Expense $800; Credit Accrued Expenses $800. Net Income −$800; CFO $0.',
  },
  {
    id: 'gt_no_entry_order',
    topic: 'foundations',
    title: 'Signed Customer Purchase Order (No Entry Today!)',
    eventDate: '2026-02-18',
    story:
      'A corporate buyer signs a standard purchase order agreeing to buy 5 refurbished laptops next month for $4,500. No deposit was paid, and no laptops have shipped yet.',
    assumptions: 'Ordinary cancellable/standard executory contract; neither party has performed.',
    economicQuestion: 'What accounting entry should be recorded on February 18?',
    economicOptions: [
      {
        id: 'no_entry',
        label: 'No journal entry today — neither party has delivered goods or paid cash yet.',
        isCorrect: true,
        feedback: 'Exactly right! Signing an ordinary purchase order creates backlog/pipeline information, NOT accounting revenue, AR, or a liability until delivery or cash payment occurs.',
      },
      {
        id: 'book_ar_rev',
        label: 'Debit Accounts Receivable $4,500; Credit Revenue $4,500.',
        isCorrect: false,
        feedback: 'A signed order is not earned revenue under U.S. GAAP! You cannot book Revenue or AR until control of the laptops transfers to the customer.',
      },
    ],
    isNoEntry: true,
    noEntryExplanation:
      'Legitimate "No Entry Today": Until either cash changes hands (creating Deferred Revenue) or the laptops are delivered (earning Revenue & AR), no accounting transaction has occurred.',
    openingBalances: BASE_OPENING,
    canonicalEntries: [
      {
        id: 'gt-no-entry-1',
        date: '2026-02-18',
        periodId: '2026-02',
        description: 'Signed ordinary customer purchase order — no performance yet (No Entry)',
        lines: [],
        isNoEntry: true,
      },
    ],
    expectedAccounts: [],
    expectedNetIncomeDelta: 0,
    expectedCfoDelta: 0,
    expectedCashDelta: 0,
    plainSummary: 'No journal entry today. Zero change to Income Statement, Balance Sheet, or Cash Flow Statement.',
  },
];

export const PAIRED_CONTRAST_EXERCISES: readonly PairedContrastExercise[] = [
  {
    id: 'pair_cash_vs_credit_sale',
    topic: 'foundations',
    title: 'Pair 1: Sell Laptop for Cash vs. On Credit',
    whatChanged: 'Same $900 laptop ($600 cost) delivered today — only payment timing changes (cash today vs. Net-30).',
    scenarioA: {
      label: 'A · Cash Sale ($900 paid today)',
      story: 'Delivered laptop for $900 cash today (cost $600).',
      openingBalances: BASE_OPENING,
      entries: [
        {
          id: 'p1-a1',
          date: '2026-02-10',
          periodId: '2026-02',
          description: 'Cash sale of laptop',
          cashFlowTag: 'operating',
          lines: [
            { account: '1000', debit: dollars(900), credit: 0 },
            { account: '4000', debit: 0, credit: dollars(900) },
          ],
        },
        {
          id: 'p1-a2',
          date: '2026-02-10',
          periodId: '2026-02',
          description: 'COGS of laptop',
          lines: [
            { account: '5000', debit: dollars(600), credit: 0 },
            { account: '1200', debit: 0, credit: dollars(600) },
          ],
        },
      ],
    },
    scenarioB: {
      label: 'B · Credit Sale ($900 due next month)',
      story: 'Delivered laptop for $900 on Net-30 credit (cost $600).',
      openingBalances: BASE_OPENING,
      entries: [
        {
          id: 'p1-b1',
          date: '2026-02-10',
          periodId: '2026-02',
          description: 'Credit sale of laptop',
          lines: [
            { account: '1100', debit: dollars(900), credit: 0 },
            { account: '4000', debit: 0, credit: dollars(900) },
          ],
        },
        {
          id: 'p1-b2',
          date: '2026-02-10',
          periodId: '2026-02',
          description: 'COGS of laptop',
          lines: [
            { account: '5000', debit: dollars(600), credit: 0 },
            { account: '1200', debit: 0, credit: dollars(600) },
          ],
        },
      ],
    },
    question: 'Which statement lines are IDENTICAL between Cash Sale (A) and Credit Sale (B), and which differ?',
    options: [
      {
        id: 'is_same_cf_diff',
        label: 'Income Statement (Revenue $900, Profit $300) is IDENTICAL; Cash & CFO (+$900 vs $0) and AR ($0 vs +$900) differ.',
        isCorrect: true,
        feedback: 'Exactly! Accrual Income Statement depends on delivery, not payment timing. Payment timing changes the mix of Cash vs. AR and Operating Cash Flow.',
      },
      {
        id: 'is_diff',
        label: 'Credit Sale (B) has $0 Revenue and $0 Profit until cash is collected.',
        isCorrect: false,
        feedback: 'Under U.S. GAAP accrual accounting, both sales earn $900 Revenue and $300 Profit when the laptop is delivered.',
      },
    ],
    keyTakeaway: 'Revenue & Net Income follow delivery; Cash & CFO follow payment.',
  },
  {
    id: 'pair_cash_before_vs_after_service',
    topic: 'liabilities_equity',
    title: 'Pair 2: Collect Cash BEFORE Service vs. AFTER Service',
    whatChanged: 'Same $1,200 service contract — collect cash upfront before performing vs. deliver service first on credit.',
    scenarioA: {
      label: 'A · Cash Collected BEFORE Delivery',
      story: 'Customer pays $1,200 cash today; service will be delivered next month.',
      openingBalances: BASE_OPENING,
      entries: [
        {
          id: 'p2-a1',
          date: '2026-02-10',
          periodId: '2026-02',
          description: 'Upfront customer deposit',
          cashFlowTag: 'operating',
          lines: [
            { account: '1000', debit: dollars(1200), credit: 0 },
            { account: '2200', debit: 0, credit: dollars(1200) },
          ],
        },
      ],
    },
    scenarioB: {
      label: 'B · Service Delivered FIRST (Paid Later)',
      story: 'Delivered $1,200 service today; customer will pay next month.',
      openingBalances: BASE_OPENING,
      entries: [
        {
          id: 'p2-b1',
          date: '2026-02-10',
          periodId: '2026-02',
          description: 'Service delivered on credit',
          lines: [
            { account: '1100', debit: dollars(1200), credit: 0 },
            { account: '4100', debit: 0, credit: dollars(1200) },
          ],
        },
      ],
    },
    question: 'Compare A (Cash Before) vs. B (Service First): how do Net Income and CFO diverge?',
    options: [
      {
        id: 'diverge',
        label: 'A gives $0 Net Income & +$1,200 CFO (Deferred Revenue liability). B gives +$1,200 Net Income & $0 CFO (AR asset).',
        isCorrect: true,
        feedback: 'Crystal clear! Upfront cash builds a liability (Deferred Revenue) and boosts CFO immediately; delivering on credit earns Net Income immediately and creates an AR asset.',
      },
      {
        id: 'same_cfo',
        label: 'Both give +$1,200 Net Income and +$1,200 CFO.',
        isCorrect: false,
        feedback: 'Look at the two statements side by side: A has cash with no earned revenue yet; B has earned revenue with no cash yet!',
      },
    ],
    keyTakeaway: 'Cash before work = Deferred Revenue (+CFO, $0 NI). Work before cash = Accounts Receivable (+NI, $0 CFO).',
  },
  {
    id: 'pair_capex_vs_repairs',
    topic: 'assets_wc',
    title: 'Pair 3: Buy $4,000 Equipment (CapEx) vs. Pay $4,000 Ordinary Repairs',
    whatChanged: 'Same $4,000 cash leaves the bank today — buying a 5-year diagnostic bench vs. routine shop repairs.',
    scenarioA: {
      label: 'A · Buy Equipment ($4,000 CapEx)',
      story: 'Paid $4,000 cash for a diagnostic workstation (5-year useful life).',
      openingBalances: BASE_OPENING,
      entries: [
        {
          id: 'p3-a1',
          date: '2026-02-10',
          periodId: '2026-02',
          description: 'Purchased diagnostic bench (CapEx)',
          cashFlowTag: 'investing',
          lines: [
            { account: '1500', debit: dollars(4000), credit: 0 },
            { account: '1000', debit: 0, credit: dollars(4000) },
          ],
        },
      ],
    },
    scenarioB: {
      label: 'B · Pay Routine Repairs ($4,000 Expense)',
      story: 'Paid $4,000 cash for ordinary shop repairs & maintenance.',
      openingBalances: BASE_OPENING,
      entries: [
        {
          id: 'p3-b1',
          date: '2026-02-10',
          periodId: '2026-02',
          description: 'Paid ordinary repairs expense',
          cashFlowTag: 'operating',
          lines: [
            { account: '6100', debit: dollars(4000), credit: 0 },
            { account: '1000', debit: 0, credit: dollars(4000) },
          ],
        },
      ],
    },
    question: 'Ending Cash drops by $4,000 in BOTH cases. What differs across the three statements?',
    options: [
      {
        id: 'capex_vs_opex',
        label: 'CapEx (A) leaves Net Income & CFO at $0 (shows −$4,000 in Investing & +$4,000 PP&E). Repairs (B) cuts Net Income & CFO by −$4,000.',
        isCorrect: true,
        feedback: 'Spot on! That is why aggressive capitalization inflates EBITDA, Net Income, AND Operating Cash Flow — even though total cash leaving the bank is identical!',
      },
      {
        id: 'same_ni',
        label: 'Both reduce Net Income by $4,000 immediately.',
        isCorrect: false,
        feedback: 'Capitalized equipment sits on the Balance Sheet as PP&E and hits the Income Statement gradually via Depreciation over future periods.',
      },
    ],
    keyTakeaway: 'Capitalizing vs. expensing changes Net Income, EBITDA, and CFO — even when the same $4,000 leaves the bank!',
  },
  {
    id: 'pair_borrow_vs_earn',
    topic: 'cash_flow',
    title: 'Pair 4: Borrow $10,000 vs. Earn $10,000 Service Revenue',
    whatChanged: 'Same +$10,000 cash arrives in the bank — via a bank loan vs. delivering consulting services for cash.',
    scenarioA: {
      label: 'A · Borrow $10,000 Bank Loan',
      story: 'Signed a 3-year note payable and received $10,000 cash from the bank.',
      openingBalances: BASE_OPENING,
      entries: [
        {
          id: 'p4-a1',
          date: '2026-02-10',
          periodId: '2026-02',
          description: 'Proceeds from bank term loan',
          cashFlowTag: 'financing',
          lines: [
            { account: '1000', debit: dollars(10000), credit: 0 },
            { account: '2500', debit: 0, credit: dollars(10000) },
          ],
        },
      ],
    },
    scenarioB: {
      label: 'B · Earn $10,000 Service Revenue (Cash)',
      story: 'Delivered IT setup services and collected $10,000 cash immediately.',
      openingBalances: BASE_OPENING,
      entries: [
        {
          id: 'p4-b1',
          date: '2026-02-10',
          periodId: '2026-02',
          description: 'Cash service revenue earned',
          cashFlowTag: 'operating',
          lines: [
            { account: '1000', debit: dollars(10000), credit: 0 },
            { account: '4100', debit: 0, credit: dollars(10000) },
          ],
        },
      ],
    },
    question: 'Cash rises by $10,000 in BOTH scenarios. How do Equity, Liabilities, Net Income, and Cash Flow categories differ?',
    options: [
      {
        id: 'fin_vs_op',
        label: 'Borrowing (A) raises Debt & Financing Cash Flow (+$10k) with $0 Net Income/Equity change. Earning (B) raises Net Income, Retained Earnings (Equity), & Operating Cash Flow (+$10k).',
        isCorrect: true,
        feedback: 'Exactly! Borrowing adds cash by adding an equal liability (net worth unchanged). Earning revenue creates real Equity and Operating Cash Flow.',
      },
      {
        id: 'both_equity',
        label: 'Both increase Net Income and Owner’s Equity by $10,000.',
        isCorrect: false,
        feedback: 'Borrowed money must be repaid — it increases Liabilities, never Revenue or Equity!',
      },
    ],
    keyTakeaway: 'Never confuse Financing cash inflows (Debt) with Operating cash inflows (Earned Revenue).',
  },
];

export function evaluatePairedContrast(pair: PairedContrastExercise): {
  statementsA: PeriodFinancialStatements;
  statementsB: PeriodFinancialStatements;
} {
  return {
    statementsA: buildPeriodStatements({
      periodId: '2026-02',
      periodLabel: pair.scenarioA.label,
      openingBalances: pair.scenarioA.openingBalances,
      entries: pair.scenarioA.entries,
    }),
    statementsB: buildPeriodStatements({
      periodId: '2026-02',
      periodLabel: pair.scenarioB.label,
      openingBalances: pair.scenarioB.openingBalances,
      entries: pair.scenarioB.entries,
    }),
  };
}
