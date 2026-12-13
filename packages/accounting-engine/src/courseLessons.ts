import { AccountingDrillType } from './drills.js';
import { CourseTopicId } from './guidedTransactions.js';

export interface LessonWorkedTable {
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface LessonQuickCheck {
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
  explanation: string;
  mistakePatternTag: string;
}

export interface CourseLesson {
  id: string;
  moduleId: string;
  orderInModule: number;
  title: string;
  readMinutes: number;
  manualPages: string;
  summary: string;
  keyTakeaways: string[];
  /** Concise, rigorous sections written for one-thumb subway reading */
  sections: {
    heading: string;
    body: string;
    formula?: string;
  }[];
  workedTable?: LessonWorkedTable;
  deskNote: string; // "On the Desk / GAAP vs. IFRS" analyst nuance
  quickCheck: LessonQuickCheck;
}

export interface CourseModule {
  id: string;
  number: number;
  topic: CourseTopicId;
  title: string;
  subtitle: string;
  manualPages: string;
  recommendedDrill: AccountingDrillType;
  recommendedCloseChapter?: number;
  recommendedCaseId?: string;
  lessons: CourseLesson[];
}

export const COURSE_MODULES: readonly CourseModule[] = [
  // ==========================================================================
  // MODULE 1: FOUNDATIONS, U.S. GAAP & SEC FILINGS (pp. 1–51)
  // ==========================================================================
  {
    id: 'mod_1_foundations',
    number: 1,
    topic: 'foundations',
    title: 'Foundations, GAAP & SEC Filings',
    subtitle: 'The accounting framework: 4 assumptions, 4 principles, 4 constraints, and where analysts pull real data.',
    manualPages: 'pp. 1–51',
    recommendedDrill: 'statement_impact',
    recommendedCloseChapter: 1,
    lessons: [
      {
        id: 'm1_l1_gaap_pillars',
        moduleId: 'mod_1_foundations',
        orderInModule: 1,
        title: 'Assumptions, Principles & Constraints',
        readMinutes: 4,
        manualPages: 'pp. 11–40',
        summary: 'Why U.S. GAAP relies on historical cost, accrual accounting, and conservatism — and how constraints shape every line item.',
        keyTakeaways: [
          'The SEC holds legal authority over public reporting and delegates standard-setting to FASB (U.S. GAAP).',
          'Four assumptions anchor statements: Accounting Entity, Going Concern, Measurement (money), and Periodicity.',
          'Historical Cost & Conservatism mean assets rarely get marked UP to market value, but losses/write-downs hit immediately.',
        ],
        sections: [
          {
            heading: 'Four Underlying Assumptions',
            body: 'A corporation is an Accounting Entity legally separate from its owners. We assume Going Concern (it will operate indefinitely unless liquidation is imminent), measure only items expressible in currency (Measurement), and slice continuous operations into comparable quarters and years (Periodicity).',
          },
          {
            heading: 'Four Core Principles',
            body: 'Historical Cost records assets at original purchase price rather than subjective market appraisals. Revenue Recognition records sales when earned/delivered, and the Matching Principle ties expenses to the period whose revenue they helped generate — together forming Accrual Accounting. Full Disclosure requires footnotes for anything material to an investor’s judgment.',
          },
          {
            heading: 'Four Practical Constraints',
            body: 'Estimates & Judgments (useful lives, bad-debt reserves) mean accounting is never purely mechanical. Materiality skips trivial distortions, Consistency keeps policies comparable across periods, and Conservatism recognizes probable losses immediately while waiting for certainty on gains.',
          },
        ],
        workedTable: {
          caption: 'Quick Reference · U.S. GAAP vs. IFRS Alerts',
          headers: ['Area', 'U.S. GAAP', 'IFRS'],
          rows: [
            ['Inventory Costing', 'FIFO, LIFO, or Avg Cost', 'LIFO Prohibited'],
            ['PP&E Revaluation', 'Historical cost (write-downs only)', 'Upward revaluation permitted'],
            ['Impairment Reversal', 'Generally prohibited', 'Permitted (except Goodwill)'],
          ],
        },
        deskNote:
          'On the Desk: Conservatism creates asymmetric book values. Real estate bought 30 years ago stays at ancient historical cost on the Balance Sheet even if worth 10× more — which is why Book Value rarely equals Market Value.',
        quickCheck: {
          prompt:
            'A public company buys land for $2M. Five years later, an independent appraisal says the land is worth $5M. Under U.S. GAAP, what happens on the Balance Sheet?',
          options: [
            { id: 'stay_2m', label: 'It remains at $2M historical cost — no unrealized gain is recorded.' },
            { id: 'mark_5m', label: 'Write it up to $5M and book a $3M gain on the Income Statement.' },
            { id: 'avg', label: 'Report the midpoint ($3.5M) under Conservatism.' },
          ],
          correctOptionId: 'stay_2m',
          explanation:
            'Under Historical Cost and Conservatism in U.S. GAAP, upward market appraisals of PP&E/land are not booked until actually realized via a sale.',
          mistakePatternTag: 'gaap_historical_cost_confusion',
        },
      },
      {
        id: 'm1_l2_sec_filings',
        moduleId: 'mod_1_foundations',
        orderInModule: 2,
        title: 'Navigating SEC Filings (10-K, 10-Q, 8-K, Proxy)',
        readMinutes: 3,
        manualPages: 'pp. 41–51',
        summary: 'Where investment analysts actually read audited numbers, MD&A commentary, footnotes, and share counts.',
        keyTakeaways: [
          '10-K is the comprehensive audited annual filing; 10-Q is the unaudited quarterly update.',
          '8-K announces material unscheduled events (M&A, CEO exit, earnings release, debt covenant breach) within 4 business days.',
          'Item 7 (MD&A) explains management’s view of drivers; Item 8 holds the audited 3 statements and footnotes.',
        ],
        sections: [
          {
            heading: 'The Analyst’s Filing Stack',
            body: 'Form 10-K gives three years of Income Statements & Cash Flows, two years of Balance Sheets, plus exhaustive footnotes (debt maturities, leases, inventory reserves, segment margins). Form 10-Q gives quarterly snapshots and the most up-to-date basic share count on its cover page.',
          },
          {
            heading: '8-K & DEF 14A (Proxy)',
            body: 'Never wait for the next 10-Q after major news — Form 8-K files material events immediately (often attaching the press release as Exhibit 99.1). The Proxy Statement (DEF 14A) reveals executive compensation incentives, board ownership, and major shareholder stakes.',
          },
        ],
        workedTable: {
          caption: 'Key Parts of a Form 10-K',
          headers: ['Section', 'What Analysts Pull'],
          rows: [
            ['Cover Page', 'Latest basic shares outstanding (more current than B/S date)'],
            ['Item 1 & 1A', 'Business model, customer concentration, Risk Factors'],
            ['Item 7 (MD&A)', 'Volume vs. price drivers, liquidity, non-GAAP reconciliations'],
            ['Item 8', 'Audited 3 financial statements + all footnotes (taxes, debt, D&A)'],
          ],
        },
        deskNote:
          'On the Desk: Always cross-check the 10-K cover page share count when building a valuation model — it is dated weeks closer to today than the fiscal year-end Balance Sheet.',
        quickCheck: {
          prompt:
            'A company announces an unexpected $4B acquisition and a CFO resignation on Tuesday morning. Which SEC filing gives you the official details first?',
          options: [
            { id: '8k', label: 'Form 8-K (current report for material events)' },
            { id: '10k', label: 'Form 10-K (annual report)' },
            { id: 'proxy', label: 'DEF 14A Proxy Statement' },
          ],
          correctOptionId: '8k',
          explanation:
            'Form 8-K is required within 4 business days of material corporate events like M&A, executive departures, or major financings.',
          mistakePatternTag: 'sec_filing_confusion',
        },
      },
    ],
  },

  // ==========================================================================
  // MODULE 2: THE INCOME STATEMENT (pp. 52–151)
  // ==========================================================================
  {
    id: 'mod_2_income_statement',
    number: 2,
    topic: 'income_statement',
    title: 'The Income Statement',
    subtitle: 'Revenue recognition, COGS & OpEx, embedded D&A and SBC, EBIT vs. EBITDA, EPS, and dividends.',
    manualPages: 'pp. 52–151',
    recommendedDrill: 'interview_3stmt',
    recommendedCloseChapter: 4,
    lessons: [
      {
        id: 'm2_l1_rev_rec_matching',
        moduleId: 'mod_2_income_statement',
        orderInModule: 1,
        title: 'Revenue Recognition, Matching & Accrual Risk',
        readMinutes: 4,
        manualPages: 'pp. 54–78',
        summary: 'Why delivery — not cash collection — drives revenue, how bundled contracts split, and why revenue is the #1 manipulation zone.',
        keyTakeaways: [
          'Revenue reflects proceeds from core operations only; interest earned or gains on selling old trucks sit below Operating Income.',
          'Under accrual accounting, cash received upfront is Deferred Revenue (a liability) until goods/services are delivered.',
          'Bundled deliverables (e.g., hardware + 2 years of software updates) allocate price across each performance obligation.',
        ],
        sections: [
          {
            heading: 'Core Revenue vs. Non-Operating Income',
            body: 'Not every inflow is Revenue. When a retailer earns interest on its cash balance or sells a warehouse at a gain, that belongs in Non-Operating Income below EBIT — never mixed into top-line Revenue.',
          },
          {
            heading: 'Accrual vs. Cash & Manipulation Watch',
            body: 'Because accrual accounting requires judgment on delivery timing, multi-year projects, and customer returns, aggressive management teams can pull forward revenue (“channel stuffing”). Comparing Revenue growth against Accounts Receivable and CFO is the analyst’s primary lie detector.',
          },
        ],
        deskNote:
          'On the Desk: Whenever a company books a big upfront multi-year enterprise deal, read the Revenue Recognition footnote to see how much hit Revenue on Day 1 (hardware/license) vs. Deferred Revenue (ratable support).',
        quickCheck: {
          prompt:
            'An aerospace manufacturer signs a $500M order for 5 planes and collects a $50M deposit today. The first plane will not be delivered until next year. How much Revenue is recognized today?',
          options: [
            { id: 'zero', label: '$0 — the $50M deposit is Deferred Revenue (a liability) until delivery.' },
            { id: '50m', label: '$50M — because cash was collected.' },
            { id: '500m', label: '$500M — because the contract is binding.' },
          ],
          correctOptionId: 'zero',
          explanation:
            'Under U.S. GAAP accrual rules, neither signing a contract nor collecting an upfront deposit earns revenue. Revenue is recognized when control of the planes transfers to the customer.',
          mistakePatternTag: 'deposit_as_earned_revenue',
        },
      },
      {
        id: 'm2_l2_da_sbc_embedded',
        moduleId: 'mod_2_income_statement',
        orderInModule: 2,
        title: 'COGS, Embedded D&A & Stock-Based Compensation',
        readMinutes: 5,
        manualPages: 'pp. 79–123',
        summary: 'Why you often cannot see Depreciation or SBC as separate lines on the Income Statement — and where to find them.',
        keyTakeaways: [
          'COGS captures direct costs of producing/delivering goods; SG&A and R&D sit below Gross Profit.',
          'Depreciation, Amortization, and SBC are non-cash expenses usually EMBEDDED inside COGS, R&D, and SG&A.',
          'Always pull total D&A and SBC directly from the Cash Flow Statement (or footnotes) when calculating EBITDA.',
        ],
        sections: [
          {
            heading: 'Where Depreciation & SBC Hide',
            body: 'Public companies classify Income Statement expenses by function (COGS, R&D, SG&A), not by nature. Factory equipment depreciation hides inside COGS; corporate laptop depreciation hides inside SG&A; engineer equity grants (SBC) hide inside R&D. You will rarely see a standalone “Depreciation” or “SBC” row on the Income Statement.',
          },
          {
            heading: 'Straight-Line vs. Accelerated Depreciation',
            body: 'Most companies report Straight-Line Depreciation on GAAP books for smooth earnings, while using Accelerated Depreciation (MACRS) on IRS tax returns to front-load tax deductions and conserve early cash — creating Deferred Tax Liabilities (DTLs).',
            formula: 'Annual Straight-Line Depreciation = (Cost − Salvage Value) ÷ Useful Life',
          },
          {
            heading: 'Is Stock-Based Compensation “Free”?',
            body: 'SBC is non-cash (it reduces Net Income and is added back in CFO, with an offsetting credit to APIC in Equity). However, sophisticated analysts treat SBC as a REAL economic expense because issuing shares dilutes existing shareholders.',
          },
        ],
        workedTable: {
          caption: 'Worked Example · $100k Machine, $10k Salvage, 5-Yr Life',
          headers: ['Metric', 'Year 1', 'Year 2', 'Year 5 Ending'],
          rows: [
            ['Annual Straight-Line Depr.', '$18,000', '$18,000', '$18,000'],
            ['Accumulated Depreciation', '$18,000', '$36,000', '$90,000'],
            ['Net PP&E Carrying Value', '$82,000', '$64,000', '$10,000 (Salvage)'],
          ],
        },
        deskNote:
          'On the Desk: Tech companies love pitching “Adjusted EBITDA excluding SBC.” Always check SBC as a % of revenue and share count growth — adding back SBC pretends employee equity compensation costs shareholders nothing.',
        quickCheck: {
          prompt:
            'You are building an EBITDA bridge for a public software firm, but the Income Statement only lists Revenue, COGS, R&D, and SG&A (no D&A line). Where do you get total D&A?',
          options: [
            { id: 'cfs', label: 'From the Operating section of the Cash Flow Statement (or D&A footnotes).' },
            { id: 'zero', label: 'Assume D&A is $0 because it is not listed on the Income Statement.' },
            { id: 'capex', label: 'Use Capital Expenditures from Investing Cash Flows instead.' },
          ],
          correctOptionId: 'cfs',
          explanation:
            'Because D&A is embedded inside COGS/R&D/SG&A on the Income Statement, analysts pull exact total D&A from the Cash Flow Statement operating add-back (and verify in the PP&E/Intangibles footnotes).',
          mistakePatternTag: 'ebitda_da_source_confusion',
        },
      },
      {
        id: 'm2_l3_ebit_ebitda_eps',
        moduleId: 'mod_2_income_statement',
        orderInModule: 3,
        title: 'EBIT, EBITDA, Diluted EPS & Dividends',
        readMinutes: 4,
        manualPages: 'pp. 124–151',
        summary: 'Comparing operating profitability across capital structures, why Diluted EPS matters, and why dividends skip the Income Statement.',
        keyTakeaways: [
          'EBIT (Operating Income) strips out financing (interest) and tax differences; EBITDA also adds back non-cash D&A.',
          'Diluted EPS incorporates in-the-money options, RSUs, and convertibles — always use Diluted EPS in valuation multiples.',
          'Common dividends are a distribution of Retained Earnings (CFF), NEVER an expense on the Income Statement.',
        ],
        sections: [
          {
            heading: 'EBIT vs. EBITDA',
            body: 'EBIT measures core operating profit before financing and taxes. EBITDA adds back D&A to approximate operating cash generation before working capital and CapEx — useful for comparing firms with different depreciation schedules, but dangerous if you ignore heavy maintenance CapEx.',
            formula: 'EBITDA = Operating Income (EBIT) + Depreciation & Amortization',
          },
          {
            heading: 'Basic vs. Diluted EPS & Dividends',
            body: 'Basic EPS divides Net Income available to common shareholders by weighted-average basic shares. Diluted EPS adds potentially dilutive securities (employee options via Treasury Stock Method, RSUs, convertible bonds). Preferred dividends reduce Net Income available to common; common dividends do NOT reduce Net Income at all.',
            formula: 'Diluted EPS = (Net Income − Preferred Dividends) ÷ Weighted-Avg Diluted Shares',
          },
        ],
        deskNote:
          'On the Desk: Always verify whether a company’s “Adjusted EBITDA” strips out recurring restructuring charges or SBC. Clean comparability requires reading the reconciliation table in the earnings release.',
        quickCheck: {
          prompt:
            'A profitable company declares and pays $50M in common stock dividends during Q4. What is the impact on Q4 Net Income?',
          options: [
            { id: 'zero', label: '$0 impact — common dividends reduce Retained Earnings and Cash, never Net Income.' },
            { id: 'minus_50', label: 'Net Income drops by $50M.' },
            { id: 'tax_shield', label: 'Net Income drops by $37.5M after a 25% tax shield.' },
          ],
          correctOptionId: 'zero',
          explanation:
            'Common dividends are a return of after-tax capital to owners, not an operating expense. They reduce Retained Earnings on the Balance Sheet and appear in Financing Cash Flows.',
          mistakePatternTag: 'dividend_as_expense_error',
        },
      },
    ],
  },

  // ==========================================================================
  // MODULE 3: BALANCE SHEET & DOUBLE-ENTRY MECHANICS (pp. 152–192)
  // ==========================================================================
  {
    id: 'mod_3_balance_sheet',
    number: 3,
    topic: 'foundations',
    title: 'Balance Sheet & Double-Entry Linkages',
    subtitle: 'Sources vs. Uses of funds, T-accounts, how every I/S line flows into Retained Earnings, and liquidity order.',
    manualPages: 'pp. 152–192',
    recommendedDrill: 'statement_impact',
    recommendedCloseChapter: 1,
    lessons: [
      {
        id: 'm3_l1_equation_taccounts',
        moduleId: 'mod_3_balance_sheet',
        orderInModule: 1,
        title: 'The Accounting Equation & T-Accounts',
        readMinutes: 4,
        manualPages: 'pp. 153–177',
        summary: 'Why the Balance Sheet must always balance — Assets (Uses of Funds) = Liabilities + Equity (Sources of Funds) — and how Debits & Credits work.',
        keyTakeaways: [
          'The Income Statement is a video (activity over a period); the Balance Sheet is a photograph (balances at a single date).',
          'Debits increase Assets & Expenses; Credits increase Liabilities, Equity & Revenue.',
          'Every transaction touches at least two accounts so Total Debits = Total Credits at all times.',
        ],
        sections: [
          {
            heading: 'Sources Equal Uses',
            body: 'Every dollar of resources a business owns (Assets) had to come from somewhere: either creditors (Liabilities) or owners/reinvested profits (Shareholders’ Equity). That is why Assets = Liabilities + Equity is not a coincidence — it is a tautology.',
            formula: 'Assets (Uses of Funds) = Liabilities + Shareholders’ Equity (Sources of Funds)',
          },
          {
            heading: 'The Double-Entry Sign Rule (T-Accounts)',
            body: 'Forget “debit = bad, credit = good.” In accounting, Debit simply means LEFT side of a T-account and Credit means RIGHT side. Assets and Expenses sit on the left (increase with Debits); Liabilities, Equity, and Revenue sit on the right (increase with Credits).',
          },
        ],
        workedTable: {
          caption: 'Normal Balances · Debit vs. Credit Cheat Sheet',
          headers: ['Account Class', 'To Increase', 'To Decrease', 'Examples'],
          rows: [
            ['Assets', 'Debit (Dr)', 'Credit (Cr)', 'Cash, AR, Inventory, PP&E'],
            ['Expenses / COGS', 'Debit (Dr)', 'Credit (Cr)', 'COGS, Wages, D&A, Interest'],
            ['Liabilities', 'Credit (Cr)', 'Debit (Dr)', 'AP, Accrued Exp., Deferred Rev., Debt'],
            ['Equity', 'Credit (Cr)', 'Debit (Dr)', 'Common Stock, APIC, Retained Earnings'],
            ['Revenue', 'Credit (Cr)', 'Debit (Dr)', 'Product Sales, Subscriptions'],
          ],
        },
        deskNote:
          'On the Desk: Remember that books can balance (Debits = Credits) and STILL be economically wrong — e.g., debiting COGS instead of Inventory when buying unsold goods balances the Balance Sheet while misstating Gross Profit!',
        quickCheck: {
          prompt:
            'A company borrows $10,000 cash from a bank on a 3-year note. What is the balanced journal entry?',
          options: [
            { id: 'dr_cash_cr_debt', label: 'Debit Cash $10,000 / Credit Long-Term Debt $10,000' },
            { id: 'dr_debt_cr_cash', label: 'Debit Long-Term Debt $10,000 / Credit Cash $10,000' },
            { id: 'dr_cash_cr_rev', label: 'Debit Cash $10,000 / Credit Revenue $10,000' },
          ],
          correctOptionId: 'dr_cash_cr_debt',
          explanation:
            'Cash (an Asset) increases with a Debit, and Long-Term Debt (a Liability) increases with a Credit. Borrowing creates zero revenue and zero profit.',
          mistakePatternTag: 'borrow_vs_earn_confusion',
        },
      },
      {
        id: 'm3_l2_is_to_bs_bridge',
        moduleId: 'mod_3_balance_sheet',
        orderInModule: 2,
        title: 'How the Income Statement Flows Into the Balance Sheet',
        readMinutes: 4,
        manualPages: 'pp. 178–192',
        summary: 'Retained Earnings is the bridge linking Income Statement activity to Balance Sheet equity — and Assets/Liabilities are ordered by liquidity & maturity.',
        keyTakeaways: [
          'Every dollar of Revenue boosts Retained Earnings; every dollar of Expense reduces Retained Earnings.',
          'Pure Balance Sheet swaps (buying inventory for cash, collecting AR, borrowing/repaying principal) do NOT touch Retained Earnings.',
          'Assets appear in descending liquidity (Cash first); Liabilities appear in order of maturity (Current <12 months first).',
        ],
        sections: [
          {
            heading: 'The Retained Earnings Bridge',
            body: 'At the end of every period, Net Income flows straight into Retained Earnings inside Shareholders’ Equity (minus any common dividends declared). That is why a $100 revenue sale on credit raises AR by +$100 (Asset) and Retained Earnings by +$100 (Equity), keeping the Balance Sheet perfectly balanced.',
            formula: 'Ending Retained Earnings = Beginning RE + Net Income − Dividends Declared',
          },
          {
            heading: 'Current vs. Non-Current Classification',
            body: 'Current Assets convert to cash or get consumed within 12 months (Cash, Marketable Securities, AR, Inventory, Prepaids). Current Liabilities come due within 12 months (AP, Accrued Expenses, Short-Term Debt / Current Portion of LT Debt, Current Deferred Revenue).',
          },
        ],
        deskNote:
          'On the Desk: When a 5-year bond enters its final 12 months before maturity, it migrates from Long-Term Debt up into Current Liabilities (“Current Portion of Long-Term Debt”) — immediately squeezing the Current Ratio!',
        quickCheck: {
          prompt:
            'Which of the following transactions changes Retained Earnings on the day it occurs?',
          options: [
            { id: 'accrue_wage', label: 'Employees work the final week of March ($500 wages to be paid in April).' },
            { id: 'collect_ar', label: 'A customer pays $900 cash for a laptop sold on credit last month.' },
            { id: 'buy_inv', label: 'The company buys $2,000 of unsold inventory for cash.' },
          ],
          correctOptionId: 'accrue_wage',
          explanation:
            'Accruing earned wages records $500 Wages Expense (reducing Net Income & Retained Earnings) and +$500 Accrued Expenses. Collecting AR and buying inventory are pure Balance Sheet asset swaps with zero I/S impact.',
          mistakePatternTag: 'double_counted_revenue_on_collection',
        },
      },
    ],
  },

  // ==========================================================================
  // MODULE 4: ASSETS DEEP DIVE (pp. 193–235)
  // ==========================================================================
  {
    id: 'mod_4_assets',
    number: 4,
    topic: 'assets_wc',
    title: 'Assets: Working Capital, Inventory, PP&E & Goodwill',
    subtitle: 'FIFO vs. LIFO & LIFO Reserve, inventory write-downs, PP&E disposals, intangible amortization, and goodwill impairment.',
    manualPages: 'pp. 193–235',
    recommendedDrill: 'fifo_lifo',
    recommendedCloseChapter: 2,
    recommendedCaseId: 'case_margin_up_inv_surge',
    lessons: [
      {
        id: 'm4_l1_inventory_lifo_fifo',
        moduleId: 'mod_4_assets',
        orderInModule: 1,
        title: 'Inventory Costing: FIFO, LIFO & the LIFO Reserve',
        readMinutes: 5,
        manualPages: 'pp. 201–214',
        summary: 'Why LIFO lowers taxes in an inflationary environment, how to convert a LIFO company to FIFO for peer comps, and how write-downs work.',
        keyTakeaways: [
          'In RISING prices: LIFO expenses the newest (highest) costs → Higher COGS, Lower Net Income, Lower Taxes, HIGHER Cash Flow!',
          'In RISING prices: FIFO leaves the newest (highest) costs on the Balance Sheet → Higher Ending Inventory and Higher Gross Margin.',
          'LIFO Reserve bridges LIFO to FIFO: FIFO Inventory = LIFO Inventory + LIFO Reserve; FIFO COGS = LIFO COGS − ΔLIFO Reserve.',
        ],
        sections: [
          {
            heading: 'Why Companies Choose LIFO (Tax Shield!)',
            body: 'Cost-flow assumptions do not have to match physical warehouse movement. Under the IRS LIFO conformity rule, if a U.S. firm uses LIFO for tax reporting to get higher COGS and lower cash taxes during inflation, it must also use LIFO on its GAAP financials. IFRS bans LIFO entirely.',
            formula: 'FIFO Inventory = LIFO Inventory + LIFO Reserve',
          },
          {
            heading: 'Inventory Write-Downs (Lower of Cost or NRV)',
            body: 'If inventory becomes obsolete or damaged so its Net Realizable Value drops below historical cost, Conservatism forces an immediate write-down: Credit Inventory (Asset ↓) and Debit COGS or Loss on Write-Down (Net Income ↓, non-cash on CFO). Under U.S. GAAP, write-downs cannot be reversed later.',
          },
        ],
        workedTable: {
          caption: 'Worked Example · Buy 100 units @ $10, then 100 @ $14; Sell 100 units',
          headers: ['Metric (Rising Prices)', 'FIFO', 'LIFO', 'Weighted Avg ($12)'],
          rows: [
            ['COGS (100 units sold)', '$1,000', '$1,400', '$1,200'],
            ['Ending Inventory (100 left)', '$1,400', '$1,000', '$1,200'],
            ['Gross Profit (at $20 price)', '$1,000', '$600', '$800'],
            ['Cash Taxes (25% rate)', '$250', '$150 (saves $100 cash!)', '$200'],
          ],
        },
        deskNote:
          'On the Desk: Never compare a LIFO retailer’s Gross Margin or Inventory Turnover directly to a FIFO competitor without adjusting by the LIFO Reserve footnote — otherwise the LIFO company looks artificially less profitable and faster-turning!',
        quickCheck: {
          prompt:
            'During a period of rising unit costs, compared to FIFO, a company using LIFO will generally report:',
          options: [
            { id: 'lifo_higher_cfo', label: 'Higher COGS, lower Net Income, lower Ending Inventory, and HIGHER Cash Flow (via lower taxes).' },
            { id: 'lifo_higher_ni', label: 'Lower COGS, higher Net Income, and higher Ending Inventory.' },
            { id: 'lifo_same_cash', label: 'Identical taxes and cash flow, since physical shipments are unchanged.' },
          ],
          correctOptionId: 'lifo_higher_cfo',
          explanation:
            'In rising prices, LIFO assigns the newest (most expensive) units to COGS — lowering reported profit and cash taxes paid, which actually boosts Operating Cash Flow!',
          mistakePatternTag: 'fifo_lifo_direction_error',
        },
      },
      {
        id: 'm4_l2_ppe_disposals_goodwill',
        moduleId: 'mod_4_assets',
        orderInModule: 2,
        title: 'PP&E Roll-Forwards, Asset Sales, Intangibles & Goodwill',
        readMinutes: 5,
        manualPages: 'pp. 215–235',
        summary: 'Tracking Net PP&E, booking gains/losses on equipment sales, and why Goodwill is created in M&A and tested for impairment.',
        keyTakeaways: [
          'Net PP&E = Gross PP&E − Accumulated Depreciation; it rolls forward via +CapEx − Depreciation − NBV of Disposals.',
          'Gain (or Loss) on Sale = Cash Proceeds − Net Book Value (NOT original cost!). Remember to subtract Gains out of CFO!',
          'Goodwill = Purchase Price − Fair Value of Net Identifiable Assets; under U.S. GAAP it is never amortized, only tested annually for impairment.',
        ],
        sections: [
          {
            heading: 'Selling a Fixed Asset (Gain/Loss & Cash Flow Trap)',
            body: 'Suppose a machine originally cost $20k, has $12k of Accumulated Depreciation (so Net Book Value = $8k), and sells for $11k cash. You remove $20k Gross PP&E and $12k Accum. Depr., debit Cash $11k, and credit a $3k Gain on Sale. On the Cash Flow Statement, the full $11k cash proceeds go into Investing (CFI), so you MUST subtract the $3k Gain out of Operating Cash Flow (CFO) to avoid double-counting!',
            formula: 'Gain / (Loss) on Disposal = Sale Proceeds − (Gross Cost − Accumulated Depreciation)',
          },
          {
            heading: 'Intangibles vs. Goodwill',
            body: 'Acquired finite-lived intangibles (patents, customer lists) amortize over their useful life (non-cash expense). Indefinite-lived intangibles (certain trademarks) and Goodwill (the M&A purchase premium above fair value of identifiable net assets) do NOT amortize — instead they face impairment write-downs if fair value drops below carrying value.',
            formula: 'Goodwill = Acquisition Purchase Price − Fair Value of Net Identifiable Assets',
          },
        ],
        deskNote:
          'On the Desk: Internally developed R&D and brand value are expensed immediately under U.S. GAAP, not capitalized as assets. That is why acquisitive companies show huge Goodwill/Intangibles while organic growers show almost none.',
        quickCheck: {
          prompt:
            'A company sells an old delivery van (Original Cost $40k, Accumulated Depreciation $32k) for $11k cash. What is the Gain or Loss on Sale?',
          options: [
            { id: 'gain_3k', label: '$3k Gain ($11k proceeds minus $8k Net Book Value)' },
            { id: 'loss_29k', label: '$29k Loss ($11k proceeds minus $40k original cost)' },
            { id: 'gain_11k', label: '$11k Gain (full cash received)' },
          ],
          correctOptionId: 'gain_3k',
          explanation:
            'Net Book Value is $40k − $32k = $8k. Selling an $8k book asset for $11k cash creates a $3k Gain (and $11k Investing cash inflow, with −$3k backed out of CFO).',
          mistakePatternTag: 'ppe_disposal_nbv_error',
        },
      },
    ],
  },

  // ==========================================================================
  // MODULE 5: LIABILITIES & SHAREHOLDERS' EQUITY (pp. 236–277)
  // ==========================================================================
  {
    id: 'mod_5_liabilities_equity',
    number: 5,
    topic: 'liabilities_equity',
    title: 'Liabilities, Leases & Shareholders’ Equity',
    subtitle: 'AP vs. Accrued Expenses, Deferred Revenue, ASC 842 Finance vs. Operating Leases, Treasury Stock & OCI.',
    manualPages: 'pp. 236–277',
    recommendedDrill: 'leases_equity',
    recommendedCloseChapter: 3,
    recommendedCaseId: 'case_saas_upfront_cash',
    lessons: [
      {
        id: 'm5_l1_operating_liab_leases',
        moduleId: 'mod_5_liabilities_equity',
        orderInModule: 1,
        title: 'Accrued Expenses, Deferred Revenue & ASC 842 Leases',
        readMinutes: 5,
        manualPages: 'pp. 237–259',
        summary: 'How operating liabilities finance working capital, and the exact Balance Sheet & Income Statement mechanics of Finance vs. Operating Leases.',
        keyTakeaways: [
          'AP tracks invoiced supplier bills; Accrued Expenses track earned-but-unpaid costs (wages, interest, utilities); Deferred Revenue tracks cash received before delivery.',
          'Under ASC 842, BOTH Finance and Operating leases put a Right-of-Use (ROU) Asset and Lease Liability on the Balance Sheet.',
          'Income Statement difference: Finance Leases split into Depreciation + Interest (boosting EBITDA!), whereas Operating Leases record a single straight-line rent expense inside OpEx.',
        ],
        sections: [
          {
            heading: 'Operating Liabilities as Free Financing',
            body: 'When Accounts Payable, Accrued Expenses, or Deferred Revenue rise, the company is holding cash longer — creating a positive Operating Cash Flow source. Notice how Deferred Revenue flips traditional working capital on its head for SaaS companies.',
          },
          {
            heading: 'Finance Leases vs. Operating Leases (ASC 842)',
            body: 'A lease is a Finance Lease if it transfers ownership, has a bargain purchase option, covers most of the asset’s useful life, or its PV of payments equals substantially all of the asset’s fair value. Both lease types start identically on the Balance Sheet (ROU Asset = PV of lease payments; Lease Liability = PV of lease payments), but diverge on the Income Statement and Cash Flow Statement.',
          },
        ],
        workedTable: {
          caption: 'ASC 842 Comparison · Finance Lease vs. Operating Lease',
          headers: ['Statement', 'Finance Lease', 'Operating Lease'],
          rows: [
            ['Balance Sheet (Day 1)', 'ROU Asset + Lease Liability (PV)', 'ROU Asset + Lease Liability (PV)'],
            ['Income Statement', 'Depreciation + Interest (front-loaded)', 'Single Straight-Line Lease Exp. (in OpEx)'],
            ['Impact on EBITDA', 'HIGHER EBITDA (D&A & Int. below EBITDA)', 'LOWER EBITDA (full rent inside OpEx)'],
            ['Cash Flow Statement', 'Interest in CFO; Principal in CFF', 'Entire cash rent payment in CFO'],
          ],
        },
        deskNote:
          'On the Desk: Credit analysts and EV/EBITDA comps watch lease classification closely! Switching an airline or retailer from Operating to Finance leases raises headline EBITDA without changing a single dollar of actual cash paid to landlords.',
        quickCheck: {
          prompt:
            'Under U.S. GAAP (ASC 842), how does a Finance Lease differ from an Operating Lease on the Income Statement?',
          options: [
            { id: 'fin_splits', label: 'A Finance Lease splits cost into Amortization/Depreciation + Interest Expense (lifting EBITDA vs. an Operating Lease).' },
            { id: 'op_off_bs', label: 'Operating Leases never appear on the Balance Sheet.' },
            { id: 'identical_is', label: 'Both record identical straight-line Rent Expense inside SG&A.' },
          ],
          correctOptionId: 'fin_splits',
          explanation:
            'Under ASC 842 both lease types sit on the Balance Sheet as ROU Asset & Lease Liability, but Finance Leases record Depreciation + Interest (excluded from EBITDA) while Operating Leases record straight-line operating lease expense inside OpEx.',
          mistakePatternTag: 'lease_classification_error',
        },
      },
      {
        id: 'm5_l2_equity_treasury_oci',
        moduleId: 'mod_5_liabilities_equity',
        orderInModule: 2,
        title: 'Common Stock, APIC, Treasury Stock & OCI',
        readMinutes: 4,
        manualPages: 'pp. 260–277',
        summary: 'Reading the Shareholders’ Equity section: how buybacks reduce equity via Treasury Stock and what hides inside Accumulated OCI.',
        keyTakeaways: [
          'Issuing stock splits proceeds into tiny Par Value (Common Stock) + the rest in Additional Paid-In Capital (APIC); SBC also credits APIC.',
          'Share buybacks record Treasury Stock as a CONTRA-EQUITY account (negative balance) — reducing Total Equity and Basic Shares Outstanding.',
          'Other Comprehensive Income (OCI) holds unrealized items bypassing Net Income (FX translation, certain marketable securities, pension adjustments).',
        ],
        sections: [
          {
            heading: 'Share Repurchases & Negative Book Equity',
            body: 'When a mature company buys back $1B of its own shares at high market multiples, Cash drops $1B and Treasury Stock (negative equity) increases by $1B. Heavy buybacks can even push Book Equity negative (e.g., McDonald’s, Starbucks) — that reflects aggressive capital return, not necessarily bankruptcy!',
            formula: 'Basic Shares Outstanding = Shares Issued − Treasury Shares',
          },
          {
            heading: 'Accumulated Other Comprehensive Income (AOCI)',
            body: 'Certain unrealized gains/losses — like translating a European subsidiary’s Balance Sheet from EUR to USD when FX rates fluctuate — would create noisy Income Statement swings. U.S. GAAP parks them in OCI, which accumulates on the Balance Sheet as AOCI.',
          },
        ],
        deskNote:
          'On the Desk: Share buybacks lift EPS whenever the Earnings Yield (E/P) exceeds the after-tax cost of cash/debt used to fund the repurchase — even though Total Net Income does not increase!',
        quickCheck: {
          prompt:
            'A company spends $200M cash to repurchase its own common shares on the open market. What happens to Shareholders’ Equity and Net Income?',
          options: [
            { id: 'eq_down_ni_zero', label: 'Shareholders’ Equity falls by $200M (via Treasury Stock); Net Income changes by $0.' },
            { id: 'ni_down_200', label: 'Net Income falls by $200M as a Repurchase Expense.' },
            { id: 'eq_up_200', label: 'Treasury Stock is an Asset, so Total Assets and Equity stay unchanged.' },
          ],
          correctOptionId: 'eq_down_ni_zero',
          explanation:
            'Treasury Stock is a contra-equity account (never an asset and never an expense). Buying back shares reduces Cash by $200M (Financing outflow) and reduces Equity by $200M with zero Net Income impact.',
          mistakePatternTag: 'treasury_stock_error',
        },
      },
    ],
  },

  // ==========================================================================
  // MODULE 6: THE CASH FLOW STATEMENT (pp. 278–300)
  // ==========================================================================
  {
    id: 'mod_6_cash_flow',
    number: 6,
    topic: 'cash_flow',
    title: 'The Cash Flow Statement',
    subtitle: 'Indirect CFO reconciliation, working-capital signs, CFI vs. CFF, and the magnifying glass on Cash.',
    manualPages: 'pp. 278–300',
    recommendedDrill: 'cfo_reconcile',
    recommendedCloseChapter: 4,
    recommendedCaseId: 'case_profit_up_cash_down',
    lessons: [
      {
        id: 'm6_l1_indirect_cfo_signs',
        moduleId: 'mod_6_cash_flow',
        orderInModule: 1,
        title: 'Indirect CFO & Working-Capital Sign Intuition',
        readMinutes: 4,
        manualPages: 'pp. 279–292',
        summary: 'Never memorize working-capital signs blindly — derive every adjustment from what actually happened to the bank account.',
        keyTakeaways: [
          'Indirect CFO = Net Income + Non-Cash Expenses (D&A, SBC) − Non-Cash Gains ± Changes in Operating Working Capital.',
          'Operating Asset UP = Cash OUT (−); Operating Asset DOWN = Cash IN (+).',
          'Operating Liability UP = Cash IN (+); Operating Liability DOWN = Cash OUT (−).',
        ],
        sections: [
          {
            heading: 'Why Asset Increases Subtract Cash',
            body: 'If Accounts Receivable rises by +$10M, you booked $10M of Revenue inside Net Income that customers have NOT paid yet → subtract $10M. If Inventory rises by +$5M, you spent $5M stocking shelves that has NOT hit COGS yet → subtract $5M.',
          },
          {
            heading: 'Why Liability Increases Add Cash',
            body: 'If Accounts Payable rises by +$4M, you received goods/services without writing the check yet → add +$4M. If Deferred Revenue rises by +$8M, customers paid cash upfront that hasn’t entered Net Income yet → add +$8M.',
            formula: 'CFO = Net Income + Non-Cash Items − ΔOperating Assets + ΔOperating Liabilities',
          },
        ],
        workedTable: {
          caption: 'Working Capital Cash Flow Sign Matrix',
          headers: ['Account', 'Balance Increases (+)', 'Balance Decreases (−)'],
          rows: [
            ['Accounts Receivable (Asset)', 'Cash Outflow (−)', 'Cash Inflow (+)'],
            ['Inventory / Prepaids (Asset)', 'Cash Outflow (−)', 'Cash Inflow (+)'],
            ['Accounts Payable / Accrued (Liab)', 'Cash Inflow (+)', 'Cash Outflow (−)'],
            ['Deferred Revenue (Liab)', 'Cash Inflow (+)', 'Cash Outflow (−)'],
          ],
        },
        deskNote:
          'On the Desk: Under U.S. GAAP, cash interest paid is ALWAYS Operating (CFO), whereas debt principal repayments and dividends paid are ALWAYS Financing (CFF).',
        quickCheck: {
          prompt:
            'A business reports $50M Net Income, $10M Depreciation, a $15M INCREASE in Accounts Receivable, and a $5M INCREASE in Accounts Payable. What is Cash Flow from Operations (CFO)?',
          options: [
            { id: 'cfo_50', label: '$50M ($50 + $10 − $15 + $5)' },
            { id: 'cfo_80', label: '$80M ($50 + $10 + $15 + $5)' },
            { id: 'cfo_40', label: '$40M ($50 + $10 − $15 − $5)' },
          ],
          correctOptionId: 'cfo_50',
          explanation:
            'Start with $50M Net Income, add back +$10M non-cash D&A, subtract −$15M for the AR asset increase, and add +$5M for the AP liability increase = $50M CFO.',
          mistakePatternTag: 'reversed_working_capital_sign',
        },
      },
      {
        id: 'm6_l2_cfi_cff_bridge',
        moduleId: 'mod_6_cash_flow',
        orderInModule: 2,
        title: 'Investing, Financing & Free Cash Flow',
        readMinutes: 4,
        manualPages: 'pp. 293–300',
        summary: 'Separating operational cash generation from capital investment (CFI) and capital structure moves (CFF), plus Free Cash Flow.',
        keyTakeaways: [
          'CFI tracks long-term asset investments: Capital Expenditures (CapEx), M&A acquisitions, and proceeds from selling PP&E/investments.',
          'CFF tracks capital raised from or returned to lenders & owners: debt borrowings/repayments, equity issuances, buybacks, dividends.',
          'Unlevered vs. Levered Free Cash Flow: standard Levered FCF = CFO − CapEx (cash left after maintaining/growing the asset base).',
        ],
        sections: [
          {
            heading: 'The Magnifying Glass on Cash',
            body: 'Every single non-cash line item change on the Balance Sheet corresponds to a line on the Cash Flow Statement (or a supplemental Non-Cash Disclosure, like acquiring equipment with a seller note). Together, Opening Cash + CFO + CFI + CFF MUST equal Ending Cash on the Balance Sheet.',
            formula: 'Free Cash Flow (FCF) = Cash Flow from Operations (CFO) − Capital Expenditures (CapEx)',
          },
        ],
        deskNote:
          'On the Desk: A company with flat EBITDA can still burn cash if CapEx exceeds Depreciation or Working Capital absorbs cash every year. Always bridge EBITDA → CFO → FCF.',
        quickCheck: {
          prompt:
            'Which line item belongs in Cash Flows from Investing Activities (CFI)?',
          options: [
            { id: 'capex', label: 'Paying $12M cash to build a new distribution warehouse (CapEx).' },
            { id: 'repay_debt', label: 'Repaying $12M of bank term-loan principal.' },
            { id: 'interest', label: 'Paying $1.2M of cash interest on senior notes.' },
          ],
          correctOptionId: 'capex',
          explanation:
            'CapEx (purchasing PP&E) is an Investing outflow (CFI). Repaying debt principal is Financing (CFF), and under U.S. GAAP cash interest paid is Operating (CFO).',
          mistakePatternTag: 'capex_classification_error',
        },
      },
    ],
  },

  // ==========================================================================
  // MODULE 7: FINANCIAL STATEMENT & RATIO ANALYSIS (pp. 301–315)
  // ==========================================================================
  {
    id: 'mod_7_ratios',
    number: 7,
    topic: 'analysis',
    title: 'Financial Statement & Ratio Analysis',
    subtitle: 'Working-capital days & Cash Conversion Cycle, Liquidity, DuPont ROE, and Leverage / Coverage ratios.',
    manualPages: 'pp. 301–315',
    recommendedDrill: 'ratio_analysis',
    recommendedCaseId: 'case_same_ebitda_diff_capex',
    lessons: [
      {
        id: 'm7_l1_activity_ccc',
        moduleId: 'mod_7_ratios',
        orderInModule: 1,
        title: 'Activity Ratios & the Cash Conversion Cycle (CCC)',
        readMinutes: 4,
        manualPages: 'pp. 303–308',
        summary: 'Measuring how many days cash stays trapped in inventory and receivables before suppliers get paid — and matching flows to average balances.',
        keyTakeaways: [
          'When pairing a flow (Revenue or COGS) with a stock (AR, Inventory, AP), use Average Balance (or consistent ending balance across peers).',
          'DSO = (AR ÷ Revenue) × 365; DIO = (Inventory ÷ COGS) × 365; DPO = (AP ÷ COGS) × 365.',
          'Cash Conversion Cycle (CCC) = DIO + DSO − DPO. Lower (or even negative!) CCC means customers and suppliers fund your growth.',
        ],
        sections: [
          {
            heading: 'Why Negative Cash Conversion Is Magic',
            body: 'If a business holds inventory for 25 days (DIO), collects from customers in 5 days (DSO), and pays suppliers in 55 days (DPO), its CCC is 25 + 5 − 55 = −25 days! It collects cash 25 days BEFORE paying its vendors — turning growth into an automatic cash fountain.',
            formula: 'CCC = DIO + DSO − DPO',
          },
          {
            heading: 'Liquidity Ratios (Current vs. Quick)',
            body: 'Current Ratio = Current Assets ÷ Current Liabilities. Quick Ratio (Acid Test) strips out Inventory and Prepaids — (Cash + Marketable Securities + AR) ÷ Current Liabilities — testing whether the firm can meet near-term obligations without fire-selling inventory.',
          },
        ],
        workedTable: {
          caption: 'Worked Example · Cash Conversion Cycle',
          headers: ['Component', 'Formula (365-day year)', 'Example'],
          rows: [
            ['DIO (Inventory Days)', '(Inventory ÷ COGS) × 365', '60 days'],
            ['DSO (Receivable Days)', '(AR ÷ Revenue) × 365', '45 days'],
            ['DPO (Payable Days)', '(AP ÷ COGS) × 365', '35 days'],
            ['Cash Conversion Cycle', 'DIO + DSO − DPO', '70 days cash tied up'],
          ],
        },
        deskNote:
          'On the Desk: Always inspect numerator AND denominator when a ratio moves! DSO can jump either because customers stopped paying (bad) OR because a surging quarter concentrated shipments in the final 2 weeks (benign).',
        quickCheck: {
          prompt:
            'A distributor has DIO = 50 days, DSO = 40 days, and DPO = 30 days. What is its Cash Conversion Cycle (CCC)?',
          options: [
            { id: 'ccc_60', label: '60 days (50 + 40 − 30)' },
            { id: 'ccc_120', label: '120 days (50 + 40 + 30)' },
            { id: 'ccc_20', label: '20 days (50 − 40 + 10)' },
          ],
          correctOptionId: 'ccc_60',
          explanation:
            'CCC = DIO (50) + DSO (40) − DPO (30) = 60 days. Paying suppliers more slowly (higher DPO) shortens the Cash Conversion Cycle.',
          mistakePatternTag: 'ccc_formula_error',
        },
      },
      {
        id: 'm7_l2_dupont_leverage',
        moduleId: 'mod_7_ratios',
        orderInModule: 2,
        title: 'DuPont ROE, Leverage & Interest Coverage',
        readMinutes: 4,
        manualPages: 'pp. 309–314',
        summary: 'Breaking Return on Equity into profitability, efficiency, and leverage — and testing credit safety with Debt/EBITDA and Interest Coverage.',
        keyTakeaways: [
          'DuPont decomposes ROE into 3 levers: Net Profit Margin × Asset Turnover × Financial Leverage (Assets ÷ Equity).',
          'High ROE driven purely by Financial Leverage (debt or buybacks) carries far more downside risk than ROE driven by Margin & Turnover.',
          'Credit analysts track Debt / EBITDA (leverage) and EBIT / Interest Expense (interest coverage) to judge solvency.',
        ],
        sections: [
          {
            heading: 'DuPont Decomposition of ROE',
            body: 'Two companies can both print 20% ROE for completely different reasons: Company A has 20% net margins and zero debt; Company B has 4% net margins and 5× leverage. DuPont immediately exposes which engine is powering ROE.',
            formula: 'ROE = (Net Income ÷ Revenue) × (Revenue ÷ Assets) × (Assets ÷ Equity)',
          },
          {
            heading: 'Leverage & Coverage Ratios',
            body: 'Total Debt / EBITDA measures how many years of operating cash proxy would pay off gross debt (Net Debt / EBITDA subtracts unrestricted cash). Interest Coverage (EBIT ÷ Interest Expense, or EBITDA ÷ Interest) measures cushion before operating profits fail to cover interest bills.',
          },
        ],
        deskNote:
          'On the Desk: Be careful with Debt-to-Equity on book values when a firm has done massive buybacks (tiny or negative Book Equity). Credit desks rely on Net Debt / EBITDA and EBIT / Interest instead.',
        quickCheck: {
          prompt:
            'Company X has a 10% Net Margin, 1.2× Asset Turnover, and 2.0× Financial Leverage (Assets ÷ Equity). Using DuPont, what is its ROE?',
          options: [
            { id: 'roe_24', label: '24.0% (10% × 1.2 × 2.0)' },
            { id: 'roe_12', label: '12.0% (10% × 1.2)' },
            { id: 'roe_13_2', label: '13.2% (10% + 1.2 + 2.0)' },
          ],
          correctOptionId: 'roe_24',
          explanation:
            'DuPont ROE multiplies all three components: 0.10 × 1.2 × 2.0 = 0.24 = 24.0% ROE.',
          mistakePatternTag: 'dupont_roe_error',
        },
      },
    ],
  },
];

export function getAllCourseLessons(): CourseLesson[] {
  return COURSE_MODULES.flatMap((m) => m.lessons);
}
