export interface AccountingGlossaryTerm {
  term: string;
  aliases?: string[];
  definition: string;
  formula?: string;
  example: string;
  topic: 'foundations' | 'income_statement' | 'assets_wc' | 'liabilities_equity' | 'cash_flow' | 'analysis';
}

export const ACCOUNTING_GLOSSARY: readonly AccountingGlossaryTerm[] = [
  {
    term: 'accrual accounting',
    aliases: ['accrual'],
    definition: 'Recognizing revenue when earned (delivered) and expenses when incurred, regardless of when cash actually moves.',
    example: 'Delivering a $900 laptop on Jan 28 records $900 revenue in January even if the customer pays in February.',
    topic: 'foundations',
  },
  {
    term: 'accounting equation',
    definition: 'The foundational identity that must hold at every point in time: Assets = Liabilities + Equity.',
    formula: 'Assets = Liabilities + Equity',
    example: '$1,000 Cash + $600 Inventory = $0 Liabilities + $1,600 Equity.',
    topic: 'foundations',
  },
  {
    term: 'accounts receivable',
    aliases: ['ar', 'receivables'],
    definition: 'Money customers owe the business for goods or services already delivered on credit.',
    example: 'When a customer buys a $900 laptop on Net-30 terms, Accounts Receivable rises by $900 until they pay.',
    topic: 'assets_wc',
  },
  {
    term: 'cost of goods sold',
    aliases: ['cogs'],
    definition: 'The direct cost of the inventory that was actually sold to customers during the period.',
    example: 'Selling a laptop that cost $600 moves $600 out of Inventory and into COGS.',
    topic: 'income_statement',
  },
  {
    term: 'gross profit',
    definition: 'Revenue minus Cost of Goods Sold — the direct profit earned before operating overhead.',
    formula: 'Gross Profit = Revenue − COGS',
    example: '$900 revenue − $600 laptop cost = $300 gross profit (33.3% gross margin).',
    topic: 'income_statement',
  },
  {
    term: 'debit',
    aliases: ['debits'],
    definition: 'The left side of a journal entry. Increases Assets and Expenses; decreases Liabilities, Equity, and Revenue.',
    example: 'Collecting $900 cash debits Cash (an Asset increases).',
    topic: 'foundations',
  },
  {
    term: 'credit',
    aliases: ['credits'],
    definition: 'The right side of a journal entry. Increases Liabilities, Equity, and Revenue; decreases Assets and Expenses.',
    example: 'Earning $900 revenue credits Revenue; shipping $600 inventory credits Inventory.',
    topic: 'foundations',
  },
  {
    term: 'working capital',
    aliases: ['net working capital', 'nwc'],
    definition: 'Operating current assets (AR, Inventory, Prepaids) minus operating current liabilities (AP, Accrued Expenses, Deferred Revenue).',
    formula: 'Operating NWC = (AR + Inventory + Prepaids) − (AP + Accrued Exp + Deferred Rev)',
    example: 'When AR or Inventory rises, cash is tied up (a cash outflow on the Cash Flow Statement).',
    topic: 'cash_flow',
  },
  {
    term: 'cash flow from operations',
    aliases: ['cfo', 'operating cash flow'],
    definition: 'Actual cash generated or consumed by core business operations during the period.',
    formula: 'CFO = Net Income + Non-Cash Expenses − ΔWorking Capital Assets + ΔWorking Capital Liabilities',
    example: 'In January: $300 Net Income − $900 AR increase + $600 Inventory decrease = $0 CFO.',
    topic: 'cash_flow',
  },
  {
    term: 'deferred revenue',
    aliases: ['unearned revenue', 'customer deposit'],
    definition: 'Cash collected from a customer BEFORE delivering the product or service. It is a liability until earned.',
    example: 'Collecting $1,200 upfront for a 12-month subscription creates $1,200 Deferred Revenue and $0 immediate revenue.',
    topic: 'liabilities_equity',
  },
  {
    term: 'accrued expenses',
    aliases: ['accrued wages', 'accrued liabilities'],
    definition: 'Expenses incurred during the current period that have not yet been paid in cash.',
    example: 'Employees earn $1,200 in the final week of March to be paid in April → Debit Wages Expense, Credit Accrued Expenses.',
    topic: 'liabilities_equity',
  },
  {
    term: 'prepaid expenses',
    aliases: ['prepaids'],
    definition: 'Cash paid upfront for future operating costs (like insurance or rent). Recorded as an asset and expensed over time.',
    example: 'Paying $900 for 3 months of insurance creates a $900 Prepaid asset; each month $300 moves to Expense.',
    topic: 'assets_wc',
  },
  {
    term: 'capex',
    aliases: ['capital expenditure', 'capital expenditures'],
    definition: 'Cash spent to acquire or upgrade long-lived PP&E. Capitalized on the Balance Sheet (not expensed immediately) and depreciated over time.',
    example: 'Buying a $10,000 diagnostic bench is CapEx (Investing outflow); a $200 routine repair is an immediate expense.',
    topic: 'assets_wc',
  },
  {
    term: 'depreciation',
    aliases: ['d&a', 'depreciation and amortization'],
    definition: 'Non-cash expense spreading the cost of PP&E over its useful life. Reduces Net Income, increases Accumulated Depreciation, and is added back to CFO.',
    formula: 'Annual Straight-Line Depreciation = (Cost − Salvage Value) ÷ Useful Life',
    example: 'A $10,000 machine with a 5-year life and $0 salvage depreciates at $2,000/year ($167/month).',
    topic: 'income_statement',
  },
  {
    term: 'ebitda',
    definition: 'Earnings Before Interest, Taxes, Depreciation, and Amortization — a proxy for pre-CapEx operating cash earnings.',
    formula: 'EBITDA = Operating Income (EBIT) + D&A',
    example: 'Two firms with identical $10M EBITDA can have vastly different Free Cash Flow if one spends $7M on maintenance CapEx.',
    topic: 'income_statement',
  },
  {
    term: 'retained earnings',
    definition: 'Cumulative Net Income kept inside the business since inception, minus cumulative Dividends declared.',
    formula: 'Ending RE = Opening RE + Net Income − Dividends',
    example: 'Retained Earnings is the bridge carrying Income Statement profit onto the Balance Sheet.',
    topic: 'liabilities_equity',
  },
  {
    term: 'stock-based compensation',
    aliases: ['sbc'],
    definition: 'Non-cash employee compensation paid in shares/options. Reduces Net Income, increases APIC (Equity), and is added back to CFO.',
    example: '$100 of SBC reduces EBIT by $100 but adds $100 back in CFO (though it dilutes existing shareholders).',
    topic: 'income_statement',
  },
  {
    term: 'allowance for doubtful accounts',
    aliases: ['bad debt'],
    definition: 'Contra-asset estimating uncollectible Accounts Receivable so Net AR reflects expected cash collection.',
    example: 'Booking $50 Bad Debt Expense reduces Net Income and raises the Allowance contra-asset by $50.',
    topic: 'assets_wc',
  },
  {
    term: 'free cash flow',
    aliases: ['fcf'],
    definition: 'Cash generated by operations after funding necessary capital expenditures.',
    formula: 'Free Cash Flow = Cash Flow from Operations − CapEx',
    example: 'A business with $10M CFO and $7M CapEx generates only $3M of Free Cash Flow.',
    topic: 'analysis',
  },
  {
    term: 'dso',
    aliases: ['days sales outstanding'],
    definition: 'Average number of days it takes to collect cash after making a credit sale.',
    formula: 'DSO = (Ending AR ÷ Period Revenue) × Days in Period',
    example: 'Rising DSO can signal slower customer payments, looser credit terms, or heavy end-of-quarter shipments.',
    topic: 'analysis',
  },
  {
    term: 'dio',
    aliases: ['days inventory outstanding'],
    definition: 'Average number of days inventory sits on the shelf before being sold.',
    formula: 'DIO = (Ending Inventory ÷ Period COGS) × Days in Period',
    example: 'Jumping DIO warns of either deliberate stock-building ahead of demand or slow-moving/obsolete goods.',
    topic: 'analysis',
  },
  {
    term: 'principal repayment',
    definition: 'Returning borrowed loan principal to a lender. Reduces Cash and Debt (Financing outflow) — NOT an Income Statement expense.',
    example: 'Paying $1,000 of loan principal + $60 of interest records $60 Interest Expense (Operating) and $1,000 Debt reduction (Financing).',
    topic: 'liabilities_equity',
  },
];

const GLOSSARY_MAP = new Map<string, AccountingGlossaryTerm>();
for (const entry of ACCOUNTING_GLOSSARY) {
  GLOSSARY_MAP.set(entry.term.toLowerCase(), entry);
  for (const a of entry.aliases ?? []) {
    GLOSSARY_MAP.set(a.toLowerCase(), entry);
  }
}

export function lookupAccountingTerm(term: string): AccountingGlossaryTerm | null {
  return GLOSSARY_MAP.get(term.trim().toLowerCase()) ?? null;
}
