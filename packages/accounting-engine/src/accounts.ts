export type AccountCode =
  | '1000' // Cash
  | '1100' // Accounts Receivable
  | '1150' // Allowance for Doubtful Accounts (contra-asset)
  | '1200' // Inventory
  | '1300' // Prepaid Expenses
  | '1500' // Property, Plant & Equipment (PP&E)
  | '1550' // Accumulated Depreciation (contra-asset)
  | '1600' // Intangible Assets
  | '1700' // Goodwill
  | '2000' // Accounts Payable
  | '2100' // Accrued Expenses
  | '2200' // Deferred Revenue
  | '2300' // Taxes Payable
  | '2500' // Long-Term Debt / Notes Payable
  | '3000' // Common Stock / Paid-In Capital
  | '3100' // Additional Paid-In Capital (APIC)
  | '3200' // Retained Earnings
  | '3300' // Treasury Stock (contra-equity)
  | '3400' // Dividends Declared (contra-equity / closed to RE)
  | '4000' // Product Revenue
  | '4100' // Service & Subscription Revenue
  | '5000' // Cost of Goods Sold (COGS)
  | '6000' // Salaries & Wages Expense
  | '6100' // Rent & Repairs Expense
  | '6200' // Depreciation & Amortization Expense
  | '6300' // Stock-Based Compensation Expense
  | '6400' // Bad Debt Expense
  | '7000' // Interest Expense
  | '8000'; // Income Tax Expense

export type NormalBalance = 'debit' | 'credit';
export type AccountCategory = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
export type BalanceSheetGroup =
  | 'current_asset'
  | 'noncurrent_asset'
  | 'current_liability'
  | 'noncurrent_liability'
  | 'equity'
  | 'none';
export type IncomeStatementGroup =
  | 'revenue'
  | 'cogs'
  | 'opex'
  | 'da'
  | 'sbc'
  | 'interest'
  | 'tax'
  | 'none';

export interface AccountDef {
  code: AccountCode;
  name: string;
  shortName: string;
  category: AccountCategory;
  normalBalance: NormalBalance;
  isContra: boolean;
  bsGroup: BalanceSheetGroup;
  isGroup: IncomeStatementGroup;
  isWorkingCapital: boolean;
  definition: string;
  whereElseItAppears: string;
}

export const CHART_OF_ACCOUNTS: readonly AccountDef[] = [
  {
    code: '1000',
    name: 'Cash',
    shortName: 'Cash',
    category: 'asset',
    normalBalance: 'debit',
    isContra: false,
    bsGroup: 'current_asset',
    isGroup: 'none',
    isWorkingCapital: false,
    definition: 'Unrestricted cash on hand and in bank accounts available immediately.',
    whereElseItAppears: 'Balance Sheet (Current Assets) & Cash Flow Statement (Ending Cash bridge).',
  },
  {
    code: '1100',
    name: 'Accounts Receivable',
    shortName: 'AR',
    category: 'asset',
    normalBalance: 'debit',
    isContra: false,
    bsGroup: 'current_asset',
    isGroup: 'none',
    isWorkingCapital: true,
    definition: 'Amounts customers owe the business for goods or services already delivered on credit.',
    whereElseItAppears: 'Balance Sheet (Current Assets) & Cash Flow Statement (increase subtracts from CFO; collection adds to CFO).',
  },
  {
    code: '1150',
    name: 'Allowance for Doubtful Accounts',
    shortName: 'Allowance',
    category: 'asset',
    normalBalance: 'credit',
    isContra: true,
    bsGroup: 'current_asset',
    isGroup: 'none',
    isWorkingCapital: true,
    definition: 'A contra-asset estimating the portion of Accounts Receivable unlikely to be collected.',
    whereElseItAppears: 'Reduces Gross AR to Net AR on Balance Sheet; created via Bad Debt Expense on Income Statement.',
  },
  {
    code: '1200',
    name: 'Inventory',
    shortName: 'Inventory',
    category: 'asset',
    normalBalance: 'debit',
    isContra: false,
    bsGroup: 'current_asset',
    isGroup: 'none',
    isWorkingCapital: true,
    definition: 'Cost of goods held for sale to customers (stays an asset until sold, when it becomes COGS).',
    whereElseItAppears: 'Balance Sheet (Current Assets), Income Statement (leaves Inventory into COGS on sale), & Cash Flow Statement (working capital).',
  },
  {
    code: '1300',
    name: 'Prepaid Expenses',
    shortName: 'Prepaids',
    category: 'asset',
    normalBalance: 'debit',
    isContra: false,
    bsGroup: 'current_asset',
    isGroup: 'none',
    isWorkingCapital: true,
    definition: 'Cash paid in advance for future benefits (such as insurance or rent) not yet consumed.',
    whereElseItAppears: 'Balance Sheet (Current Assets); expensed over time on Income Statement; working-capital item on Cash Flow Statement.',
  },
  {
    code: '1500',
    name: 'Property, Plant & Equipment',
    shortName: 'PP&E',
    category: 'asset',
    normalBalance: 'debit',
    isContra: false,
    bsGroup: 'noncurrent_asset',
    isGroup: 'none',
    isWorkingCapital: false,
    definition: 'Long-lived physical operating assets (equipment, machinery, buildings) recorded at historical cost.',
    whereElseItAppears: 'Balance Sheet (Non-Current Assets); cash purchases appear under Cash Flow from Investing (CapEx).',
  },
  {
    code: '1550',
    name: 'Accumulated Depreciation',
    shortName: 'Accum. Depr.',
    category: 'asset',
    normalBalance: 'credit',
    isContra: true,
    bsGroup: 'noncurrent_asset',
    isGroup: 'none',
    isWorkingCapital: false,
    definition: 'Cumulative depreciation expense recognized to date against PP&E (a contra-asset).',
    whereElseItAppears: 'Reduces Gross PP&E to Net PP&E on Balance Sheet; mirrors Depreciation Expense on I/S & CFO add-back.',
  },
  {
    code: '1600',
    name: 'Intangible Assets',
    shortName: 'Intangibles',
    category: 'asset',
    normalBalance: 'debit',
    isContra: false,
    bsGroup: 'noncurrent_asset',
    isGroup: 'none',
    isWorkingCapital: false,
    definition: 'Identifiable non-physical long-term assets such as acquired patents, licenses, or software.',
    whereElseItAppears: 'Balance Sheet (Non-Current Assets); cash purchases appear in Investing Cash Flows.',
  },
  {
    code: '1700',
    name: 'Goodwill',
    shortName: 'Goodwill',
    category: 'asset',
    normalBalance: 'debit',
    isContra: false,
    bsGroup: 'noncurrent_asset',
    isGroup: 'none',
    isWorkingCapital: false,
    definition: 'Purchase price paid in an acquisition above the fair value of identifiable net assets (not amortized under U.S. GAAP; tested for impairment).',
    whereElseItAppears: 'Balance Sheet (Non-Current Assets).',
  },
  {
    code: '2000',
    name: 'Accounts Payable',
    shortName: 'AP',
    category: 'liability',
    normalBalance: 'credit',
    isContra: false,
    bsGroup: 'current_liability',
    isGroup: 'none',
    isWorkingCapital: true,
    definition: 'Amounts owed to suppliers for inventory or operating services received on credit.',
    whereElseItAppears: 'Balance Sheet (Current Liabilities) & Cash Flow Statement (increase adds to CFO; paying it subtracts).',
  },
  {
    code: '2100',
    name: 'Accrued Expenses',
    shortName: 'Accrued Exp.',
    category: 'liability',
    normalBalance: 'credit',
    isContra: false,
    bsGroup: 'current_liability',
    isGroup: 'none',
    isWorkingCapital: true,
    definition: 'Expenses already incurred (such as earned wages or accrued interest) that will be paid in cash next period.',
    whereElseItAppears: 'Balance Sheet (Current Liabilities), Income Statement (matched expense), & Cash Flow Statement (working capital).',
  },
  {
    code: '2200',
    name: 'Deferred Revenue',
    shortName: 'Deferred Rev.',
    category: 'liability',
    normalBalance: 'credit',
    isContra: false,
    bsGroup: 'current_liability',
    isGroup: 'none',
    isWorkingCapital: true,
    definition: 'Cash collected from customers in advance before goods or services are delivered — a performance obligation (liability).',
    whereElseItAppears: 'Balance Sheet (Current Liabilities), Cash Flow Statement (upfront cash boosts CFO), & Income Statement once earned.',
  },
  {
    code: '2300',
    name: 'Taxes Payable',
    shortName: 'Taxes Payable',
    category: 'liability',
    normalBalance: 'credit',
    isContra: false,
    bsGroup: 'current_liability',
    isGroup: 'none',
    isWorkingCapital: true,
    definition: 'Income taxes accrued on current-period taxable income but not yet remitted to tax authorities.',
    whereElseItAppears: 'Balance Sheet (Current Liabilities) & Cash Flow Statement (working capital).',
  },
  {
    code: '2500',
    name: 'Long-Term Debt',
    shortName: 'Debt',
    category: 'liability',
    normalBalance: 'credit',
    isContra: false,
    bsGroup: 'noncurrent_liability',
    isGroup: 'none',
    isWorkingCapital: false,
    definition: 'Principal borrowed under loans or notes payable. Principal repayments reduce this liability — they are NOT an expense.',
    whereElseItAppears: 'Balance Sheet (Liabilities) & Cash Flow from Financing (borrowings + / principal repayments −).',
  },
  {
    code: '3000',
    name: 'Owner’s Equity / Common Stock',
    shortName: 'Paid-In Capital',
    category: 'equity',
    normalBalance: 'credit',
    isContra: false,
    bsGroup: 'equity',
    isGroup: 'none',
    isWorkingCapital: false,
    definition: 'Capital contributed directly by owners or shareholders in exchange for ownership.',
    whereElseItAppears: 'Balance Sheet (Equity) & Cash Flow from Financing when issued for cash.',
  },
  {
    code: '3100',
    name: 'Additional Paid-In Capital',
    shortName: 'APIC',
    category: 'equity',
    normalBalance: 'credit',
    isContra: false,
    bsGroup: 'equity',
    isGroup: 'none',
    isWorkingCapital: false,
    definition: 'Shareholder capital above par value, plus equity credits from stock-based compensation.',
    whereElseItAppears: 'Balance Sheet (Equity); rises with SBC expense (non-cash add-back on CFO).',
  },
  {
    code: '3200',
    name: 'Retained Earnings',
    shortName: 'Retained Earn.',
    category: 'equity',
    normalBalance: 'credit',
    isContra: false,
    bsGroup: 'equity',
    isGroup: 'none',
    isWorkingCapital: false,
    definition: 'Cumulative Net Income earned by the business minus cumulative Dividends declared.',
    whereElseItAppears: 'Connects the Income Statement (Net Income) directly into Balance Sheet Equity each period.',
  },
  {
    code: '3300',
    name: 'Treasury Stock',
    shortName: 'Treasury Stock',
    category: 'equity',
    normalBalance: 'debit',
    isContra: true,
    bsGroup: 'equity',
    isGroup: 'none',
    isWorkingCapital: false,
    definition: 'Cost of shares repurchased by the company (contra-equity; reduces Total Equity).',
    whereElseItAppears: 'Balance Sheet (reduces Equity) & Cash Flow from Financing (buyback outflow).',
  },
  {
    code: '3400',
    name: 'Dividends Declared',
    shortName: 'Dividends',
    category: 'equity',
    normalBalance: 'debit',
    isContra: true,
    bsGroup: 'equity',
    isGroup: 'none',
    isWorkingCapital: false,
    definition: 'Distributions of profit to owners. Reduces Retained Earnings directly — NOT an Income Statement expense.',
    whereElseItAppears: 'Reduces Retained Earnings on Balance Sheet; Cash Flow from Financing when paid.',
  },
  {
    code: '4000',
    name: 'Product Revenue',
    shortName: 'Revenue',
    category: 'revenue',
    normalBalance: 'credit',
    isContra: false,
    bsGroup: 'none',
    isGroup: 'revenue',
    isWorkingCapital: false,
    definition: 'Value earned when goods (such as refurbished laptops) are delivered to customers — regardless of when cash arrives.',
    whereElseItAppears: 'Top line of Income Statement; flows into Net Income → Retained Earnings.',
  },
  {
    code: '4100',
    name: 'Service & Subscription Revenue',
    shortName: 'Service Rev.',
    category: 'revenue',
    normalBalance: 'credit',
    isContra: false,
    bsGroup: 'none',
    isGroup: 'revenue',
    isWorkingCapital: false,
    definition: 'Revenue earned ratably as services or subscriptions are delivered over time.',
    whereElseItAppears: 'Income Statement (Revenue); often earned out of Deferred Revenue.',
  },
  {
    code: '5000',
    name: 'Cost of Goods Sold',
    shortName: 'COGS',
    category: 'expense',
    normalBalance: 'debit',
    isContra: false,
    bsGroup: 'none',
    isGroup: 'cogs',
    isWorkingCapital: false,
    definition: 'Direct cost of inventory sold during the period, matched in the same period as the related sale.',
    whereElseItAppears: 'Income Statement (Revenue − COGS = Gross Profit); leaves Inventory on Balance Sheet.',
  },
  {
    code: '6000',
    name: 'Salaries & Wages Expense',
    shortName: 'Wages Exp.',
    category: 'expense',
    normalBalance: 'debit',
    isContra: false,
    bsGroup: 'none',
    isGroup: 'opex',
    isWorkingCapital: false,
    definition: 'Compensation earned by employees during the period (even if payday falls next month).',
    whereElseItAppears: 'Income Statement (Operating Expenses); unpaid portion sits in Accrued Expenses.',
  },
  {
    code: '6100',
    name: 'Rent & Repairs Expense',
    shortName: 'Rent & Repairs',
    category: 'expense',
    normalBalance: 'debit',
    isContra: false,
    bsGroup: 'none',
    isGroup: 'opex',
    isWorkingCapital: false,
    definition: 'Routine period operating costs (facility rent, ordinary repairs, utilities, expired insurance).',
    whereElseItAppears: 'Income Statement (Operating Expenses); immediately reduces Net Income.',
  },
  {
    code: '6200',
    name: 'Depreciation & Amortization Expense',
    shortName: 'D&A',
    category: 'expense',
    normalBalance: 'debit',
    isContra: false,
    bsGroup: 'none',
    isGroup: 'da',
    isWorkingCapital: false,
    definition: 'Non-cash allocation of PP&E or intangible cost over its useful life.',
    whereElseItAppears: 'Income Statement (reduces EBIT/NI), Balance Sheet (increases Accum. Depr.), & Cash Flow Statement (added back to CFO).',
  },
  {
    code: '6300',
    name: 'Stock-Based Compensation Expense',
    shortName: 'SBC',
    category: 'expense',
    normalBalance: 'debit',
    isContra: false,
    bsGroup: 'none',
    isGroup: 'sbc',
    isWorkingCapital: false,
    definition: 'Non-cash expense for equity awards granted to employees (credits APIC instead of cash).',
    whereElseItAppears: 'Income Statement (OpEx), Balance Sheet (increases APIC), & Cash Flow Statement (non-cash add-back to CFO).',
  },
  {
    code: '6400',
    name: 'Bad Debt Expense',
    shortName: 'Bad Debt',
    category: 'expense',
    normalBalance: 'debit',
    isContra: false,
    bsGroup: 'none',
    isGroup: 'opex',
    isWorkingCapital: false,
    definition: 'Estimated uncollectible credit sales recognized in the period.',
    whereElseItAppears: 'Income Statement (OpEx) & Balance Sheet (increases Allowance for Doubtful Accounts).',
  },
  {
    code: '7000',
    name: 'Interest Expense',
    shortName: 'Interest Exp.',
    category: 'expense',
    normalBalance: 'debit',
    isContra: false,
    bsGroup: 'none',
    isGroup: 'interest',
    isWorkingCapital: false,
    definition: 'Cost of borrowing money over the period (distinct from principal repayment).',
    whereElseItAppears: 'Income Statement (below EBIT); cash interest is Operating Cash Flow under U.S. GAAP.',
  },
  {
    code: '8000',
    name: 'Income Tax Expense',
    shortName: 'Tax Expense',
    category: 'expense',
    normalBalance: 'debit',
    isContra: false,
    bsGroup: 'none',
    isGroup: 'tax',
    isWorkingCapital: false,
    definition: 'Income tax incurred on pre-tax profit for the period.',
    whereElseItAppears: 'Income Statement (below EBT); unpaid portion sits in Taxes Payable on Balance Sheet.',
  },
];

const ACCOUNT_MAP = new Map<AccountCode, AccountDef>(
  CHART_OF_ACCOUNTS.map((a) => [a.code, a]),
);

export function getAccount(code: AccountCode): AccountDef {
  const found = ACCOUNT_MAP.get(code);
  if (!found) throw new Error(`Unknown account code: ${code}`);
  return found;
}
