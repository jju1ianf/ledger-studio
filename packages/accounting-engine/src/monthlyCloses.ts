import {
  AccountBalances,
  JournalEntry,
  PeriodFinancialStatements,
  buildPeriodStatements,
  rollOpeningBalances,
} from './ledger.js';
import { Cents, dollars, formatMoney } from './money.js';

export type SourceDocType =
  | 'invoice'
  | 'supplier_bill'
  | 'bank_receipt'
  | 'payroll_record'
  | 'loan_terms'
  | 'equipment_purchase'
  | 'adjustment_memo';

export interface SourceDocument {
  id: string;
  date: string;
  docType: SourceDocType;
  title: string;
  counterparty: string;
  summary: string;
  facts: string[];
  isAdjustment?: boolean;
  /** Canonical U.S. GAAP journal entries for this document */
  expectedEntries: JournalEntry[];
  /** Common realistic beginner mistake entry (often BALANCED, yet economically wrong!) for fast testing / preset hints */
  commonTrapLabel?: string;
  commonTrapEntries?: JournalEntry[];
  hint: string;
}

export interface MonthlyCloseChapter {
  chapterNumber: number;
  periodId: string;
  periodLabel: string;
  title: string;
  complicationSummary: string;
  assumptions: string;
  /** Opening balances if started standalone (in sequential campaign, rolled from prior chapter!) */
  defaultOpeningBalances: AccountBalances;
  documents: SourceDocument[];
}

export interface CloseDiagnosticIssue {
  sourceDocId: string;
  documentTitle: string;
  severity: 'error' | 'warning';
  errorPatternTag: string;
  headline: string;
  statementSymptom: string;
  explanation: string;
}

export interface CloseEvaluationReport {
  isPerfect: boolean;
  balanceSheetBalanced: boolean;
  cashReconciles: boolean;
  userStatements: PeriodFinancialStatements;
  expectedStatements: PeriodFinancialStatements;
  issues: CloseDiagnosticIssue[];
}

const CH1_OPENING: AccountBalances = {
  '1000': dollars(5000),
  '1200': dollars(1800), // 3 laptops @ $600
  '3000': dollars(6800),
};

export const MONTHLY_CLOSE_CHAPTERS: readonly MonthlyCloseChapter[] = [
  {
    chapterNumber: 1,
    periodId: '2026-01',
    periodLabel: 'January 2026',
    title: 'Month 1 · January Close (Guided Starter · 4 Events)',
    complicationSummary: 'Credit sales, buying inventory on supplier terms, cash rent, and collecting a customer payment.',
    assumptions: 'Ignore income taxes. Inventory uses specific identification ($600 per laptop).',
    defaultOpeningBalances: CH1_OPENING,
    documents: [
      {
        id: 'm1-doc1',
        date: '2026-01-06',
        docType: 'supplier_bill',
        title: 'Supplier Bill #SB-101 · Refurb Wholesalers',
        counterparty: 'Pacific Tech Wholesale',
        summary: 'Received 2 refurbished laptops ($600 each = $1,200 total). Payment due February 5 (Net-30).',
        facts: ['Quantity: 2 laptops @ $600 = $1,200', 'Terms: Net-30 (no cash paid in January)'],
        expectedEntries: [
          {
            id: 'm1-e1',
            date: '2026-01-06',
            periodId: '2026-01',
            sourceDocId: 'm1-doc1',
            description: 'Purchased 2 laptops on Net-30 supplier credit',
            lines: [
              { account: '1200', debit: dollars(1200), credit: 0 },
              { account: '2000', debit: 0, credit: dollars(1200) },
            ],
          },
        ],
        commonTrapLabel: 'Common mistake: Expense inventory immediately as COGS',
        commonTrapEntries: [
          {
            id: 'm1-e1-trap',
            date: '2026-01-06',
            periodId: '2026-01',
            sourceDocId: 'm1-doc1',
            description: 'Expensed laptop purchase directly to COGS (Trap)',
            lines: [
              { account: '5000', debit: dollars(1200), credit: 0 },
              { account: '2000', debit: 0, credit: dollars(1200) },
            ],
          },
        ],
        hint: 'Unsold laptops belong in Inventory (Asset), not COGS, with an Accounts Payable liability.',
      },
      {
        id: 'm1-doc2',
        date: '2026-01-14',
        docType: 'invoice',
        title: 'Sales Invoice #INV-201 · Harbor Media',
        counterparty: 'Harbor Media LLC',
        summary: 'Delivered 2 laptops for $950 each ($1,900 total). Customer will pay in February. Each laptop cost $600 ($1,200 total cost).',
        facts: ['Delivered Jan 14: 2 laptops @ $950 = $1,900', 'Payment terms: Net-30 (due Feb 13)', 'Cost of laptops shipped: 2 @ $600 = $1,200'],
        expectedEntries: [
          {
            id: 'm1-e2a',
            date: '2026-01-14',
            periodId: '2026-01',
            sourceDocId: 'm1-doc2',
            description: 'Credit sale of 2 laptops to Harbor Media',
            lines: [
              { account: '1100', debit: dollars(1900), credit: 0 },
              { account: '4000', debit: 0, credit: dollars(1900) },
            ],
          },
          {
            id: 'm1-e2b',
            date: '2026-01-14',
            periodId: '2026-01',
            sourceDocId: 'm1-doc2',
            description: 'Cost of 2 laptops delivered to Harbor Media',
            lines: [
              { account: '5000', debit: dollars(1200), credit: 0 },
              { account: '1200', debit: 0, credit: dollars(1200) },
            ],
          },
        ],
        hint: 'Every inventory sale has two paired parts: (1) Revenue + AR ($1,900), and (2) COGS + Inventory reduction ($1,200).',
      },
      {
        id: 'm1-doc3',
        date: '2026-01-20',
        docType: 'bank_receipt',
        title: 'Cash Sale Receipt #CR-09 · Walk-In Buyer',
        counterparty: 'Walk-in Customer',
        summary: 'Sold 1 laptop for $900 cash paid immediately. Laptop cost $600.',
        facts: ['Cash collected Jan 20: $900', 'Cost of laptop delivered: $600'],
        expectedEntries: [
          {
            id: 'm1-e3a',
            date: '2026-01-20',
            periodId: '2026-01',
            sourceDocId: 'm1-doc3',
            description: 'Cash sale of 1 laptop',
            cashFlowTag: 'operating',
            lines: [
              { account: '1000', debit: dollars(900), credit: 0 },
              { account: '4000', debit: 0, credit: dollars(900) },
            ],
          },
          {
            id: 'm1-e3b',
            date: '2026-01-20',
            periodId: '2026-01',
            sourceDocId: 'm1-doc3',
            description: 'Cost of 1 laptop sold for cash',
            lines: [
              { account: '5000', debit: dollars(600), credit: 0 },
              { account: '1200', debit: 0, credit: dollars(600) },
            ],
          },
        ],
        hint: 'Debit Cash $900 / Credit Product Revenue $900, and Debit COGS $600 / Credit Inventory $600.',
      },
      {
        id: 'm1-doc4',
        date: '2026-01-31',
        docType: 'bank_receipt',
        title: 'Shop Rent Payment · January',
        counterparty: 'Oak Street Properties',
        summary: 'Paid $400 cash for January workshop rent.',
        facts: ['Amount: $400 cash paid Jan 31', 'Covers: January 1–31 workshop rent'],
        expectedEntries: [
          {
            id: 'm1-e4',
            date: '2026-01-31',
            periodId: '2026-01',
            sourceDocId: 'm1-doc4',
            description: 'Paid January workshop rent',
            cashFlowTag: 'operating',
            lines: [
              { account: '6100', debit: dollars(400), credit: 0 },
              { account: '1000', debit: 0, credit: dollars(400) },
            ],
          },
        ],
        hint: 'Debit Rent & Repairs Expense $400; Credit Cash $400.',
      },
    ],
  },
  {
    chapterNumber: 2,
    periodId: '2026-02',
    periodLabel: 'February 2026',
    title: 'Month 2 · February Close (Late Payment & Inventory Build · 5 Events)',
    complicationSummary:
      'Harbor Media pays only part of January’s invoice on time, you pay January’s supplier bill, and you stock up ahead of spring demand.',
    assumptions: 'Opens directly at January’s verified closing balances! Ignore taxes.',
    defaultOpeningBalances: {
      '1000': dollars(5500),
      '1100': dollars(1900),
      '1200': dollars(1200),
      '2000': dollars(1200),
      '3000': dollars(6800),
      '3200': dollars(600),
    },
    documents: [
      {
        id: 'm2-doc1',
        date: '2026-02-05',
        docType: 'bank_receipt',
        title: 'Wire Payment to Pacific Tech Wholesale',
        counterparty: 'Pacific Tech Wholesale',
        summary: 'Paid $1,200 cash to settle January Supplier Bill #SB-101.',
        facts: ['Paid $1,200 cash', 'Settles Accounts Payable from Jan 6'],
        expectedEntries: [
          {
            id: 'm2-e1',
            date: '2026-02-05',
            periodId: '2026-02',
            sourceDocId: 'm2-doc1',
            description: 'Paid January supplier bill #SB-101',
            cashFlowTag: 'operating',
            lines: [
              { account: '2000', debit: dollars(1200), credit: 0 },
              { account: '1000', debit: 0, credit: dollars(1200) },
            ],
          },
        ],
        hint: 'Paying an existing supplier bill reduces Accounts Payable (Debit) and Cash (Credit) — zero new expense!',
      },
      {
        id: 'm2-doc2',
        date: '2026-02-12',
        docType: 'supplier_bill',
        title: 'Bulk Inventory Build · 4 Laptops Paid in Cash',
        counterparty: 'Pacific Tech Wholesale',
        summary: 'Bought 4 laptops ahead of spring corporate demand for $2,400 cash ($600 each).',
        facts: ['4 laptops @ $600 = $2,400 paid immediately in cash'],
        expectedEntries: [
          {
            id: 'm2-e2',
            date: '2026-02-12',
            periodId: '2026-02',
            sourceDocId: 'm2-doc2',
            description: 'Purchased 4 laptops for cash ahead of spring demand',
            cashFlowTag: 'operating',
            lines: [
              { account: '1200', debit: dollars(2400), credit: 0 },
              { account: '1000', debit: 0, credit: dollars(2400) },
            ],
          },
        ],
        hint: 'Debit Inventory $2,400; Credit Cash $2,400. Notice how inventory building consumes Operating Cash Flow!',
      },
      {
        id: 'm2-doc3',
        date: '2026-02-18',
        docType: 'bank_receipt',
        title: 'Partial Collection from Harbor Media (Late Balance)',
        counterparty: 'Harbor Media LLC',
        summary: 'Harbor Media sends $1,000 cash toward their $1,900 January invoice; $900 remains past due.',
        facts: ['Cash received Feb 18: $1,000', 'Relates to Jan 14 Invoice #INV-201'],
        expectedEntries: [
          {
            id: 'm2-e3',
            date: '2026-02-18',
            periodId: '2026-02',
            sourceDocId: 'm2-doc3',
            description: 'Partial collection of Harbor Media January receivable',
            cashFlowTag: 'operating',
            lines: [
              { account: '1000', debit: dollars(1000), credit: 0 },
              { account: '1100', debit: 0, credit: dollars(1000) },
            ],
          },
        ],
        commonTrapLabel: 'Common mistake: Record new Revenue when collecting cash',
        commonTrapEntries: [
          {
            id: 'm2-e3-trap',
            date: '2026-02-18',
            periodId: '2026-02',
            sourceDocId: 'm2-doc3',
            description: 'Recorded collection as new Revenue (Trap)',
            cashFlowTag: 'operating',
            lines: [
              { account: '1000', debit: dollars(1000), credit: 0 },
              { account: '4000', debit: 0, credit: dollars(1000) },
            ],
          },
        ],
        hint: 'Revenue was already recognized in January! Collecting cash debits Cash $1,000 and credits Accounts Receivable $1,000.',
      },
      {
        id: 'm2-doc4',
        date: '2026-02-22',
        docType: 'invoice',
        title: 'Sales Invoice #INV-208 · Cedar Analytics',
        counterparty: 'Cedar Analytics',
        summary: 'Delivered 3 laptops for $2,850 total ($950 each) on Net-30 credit. Cost was $1,800 (3 × $600).',
        facts: ['Revenue: $2,850 on Net-30 credit', 'COGS: $1,800'],
        expectedEntries: [
          {
            id: 'm2-e4a',
            date: '2026-02-22',
            periodId: '2026-02',
            sourceDocId: 'm2-doc4',
            description: 'Credit sale of 3 laptops to Cedar Analytics',
            lines: [
              { account: '1100', debit: dollars(2850), credit: 0 },
              { account: '4000', debit: 0, credit: dollars(2850) },
            ],
          },
          {
            id: 'm2-e4b',
            date: '2026-02-22',
            periodId: '2026-02',
            sourceDocId: 'm2-doc4',
            description: 'Cost of 3 laptops delivered to Cedar Analytics',
            lines: [
              { account: '5000', debit: dollars(1800), credit: 0 },
              { account: '1200', debit: 0, credit: dollars(1800) },
            ],
          },
        ],
        hint: 'Debit AR $2,850 / Credit Revenue $2,850, and Debit COGS $1,800 / Credit Inventory $1,800.',
      },
      {
        id: 'm2-doc5',
        date: '2026-02-28',
        docType: 'bank_receipt',
        title: 'Shop Rent Payment · February',
        counterparty: 'Oak Street Properties',
        summary: 'Paid $400 cash for February workshop rent.',
        facts: ['Amount: $400 cash paid Feb 28'],
        expectedEntries: [
          {
            id: 'm2-e5',
            date: '2026-02-28',
            periodId: '2026-02',
            sourceDocId: 'm2-doc5',
            description: 'Paid February workshop rent',
            cashFlowTag: 'operating',
            lines: [
              { account: '6100', debit: dollars(400), credit: 0 },
              { account: '1000', debit: 0, credit: dollars(400) },
            ],
          },
        ],
        hint: 'Debit Rent & Repairs Expense $400; Credit Cash $400.',
      },
    ],
  },
  {
    chapterNumber: 3,
    periodId: '2026-03',
    periodLabel: 'March 2026',
    title: 'Month 3 · March Close (Hiring, Accrued Wages & Prepaids · 6 Events)',
    complicationSummary:
      'Hired a technician whose final week of wages is paid next month, prepaid 3 months of insurance, and collected prior receivables.',
    assumptions: 'Ignore taxes. Prepaid insurance amortizes straight-line ($300/month).',
    defaultOpeningBalances: {
      '1000': dollars(2500),
      '1100': dollars(3750),
      '1200': dollars(1800),
      '3000': dollars(6800),
      '3200': dollars(1250),
    },
    documents: [
      {
        id: 'm3-doc1',
        date: '2026-03-01',
        docType: 'bank_receipt',
        title: '3-Month Shop Insurance Policy (Prepaid)',
        counterparty: 'Sentinel Insurance',
        summary: 'Paid $900 cash on March 1 covering March, April, and May ($300 per month).',
        facts: ['Cash paid March 1: $900', 'Coverage: 3 months (Mar–May)'],
        expectedEntries: [
          {
            id: 'm3-e1',
            date: '2026-03-01',
            periodId: '2026-03',
            sourceDocId: 'm3-doc1',
            description: 'Prepaid 3-month shop insurance policy',
            cashFlowTag: 'operating',
            lines: [
              { account: '1300', debit: dollars(900), credit: 0 },
              { account: '1000', debit: 0, credit: dollars(900) },
            ],
          },
        ],
        hint: 'Record the full $900 upfront payment to Prepaid Expenses (Asset), then expense 1 month ($300) at month-end.',
      },
      {
        id: 'm3-doc2',
        date: '2026-03-10',
        docType: 'bank_receipt',
        title: 'Customer Collections (Harbor Media + Cedar Analytics)',
        counterparty: 'Harbor Media & Cedar Analytics',
        summary: 'Collected $900 remaining from Harbor Media + $2,850 from Cedar Analytics = $3,750 total cash.',
        facts: ['Cash received: $3,750', 'Clears all prior AR'],
        expectedEntries: [
          {
            id: 'm3-e2',
            date: '2026-03-10',
            periodId: '2026-03',
            sourceDocId: 'm3-doc2',
            description: 'Collected prior receivables from Harbor Media & Cedar Analytics',
            cashFlowTag: 'operating',
            lines: [
              { account: '1000', debit: dollars(3750), credit: 0 },
              { account: '1100', debit: 0, credit: dollars(3750) },
            ],
          },
        ],
        hint: 'Debit Cash $3,750; Credit Accounts Receivable $3,750.',
      },
      {
        id: 'm3-doc3',
        date: '2026-03-15',
        docType: 'bank_receipt',
        title: 'Cash Sales · 2 Laptops Delivered',
        counterparty: 'Retail Buyers',
        summary: 'Sold 2 laptops for $1,900 cash total. Cost was $1,200 (2 × $600).',
        facts: ['Cash collected: $1,900', 'COGS: $1,200'],
        expectedEntries: [
          {
            id: 'm3-e3a',
            date: '2026-03-15',
            periodId: '2026-03',
            sourceDocId: 'm3-doc3',
            description: 'Cash sale of 2 laptops',
            cashFlowTag: 'operating',
            lines: [
              { account: '1000', debit: dollars(1900), credit: 0 },
              { account: '4000', debit: 0, credit: dollars(1900) },
            ],
          },
          {
            id: 'm3-e3b',
            date: '2026-03-15',
            periodId: '2026-03',
            sourceDocId: 'm3-doc3',
            description: 'COGS of 2 laptops sold',
            lines: [
              { account: '5000', debit: dollars(1200), credit: 0 },
              { account: '1200', debit: 0, credit: dollars(1200) },
            ],
          },
        ],
        hint: 'Debit Cash $1,900 / Credit Revenue $1,900, and Debit COGS $1,200 / Credit Inventory $1,200.',
      },
      {
        id: 'm3-doc4',
        date: '2026-03-21',
        docType: 'payroll_record',
        title: 'Bi-Weekly Payroll Paid (Weeks 1–3)',
        counterparty: 'Shop Technician',
        summary: 'Paid $1,500 cash wages for the first three weeks of March.',
        facts: ['Cash wages paid: $1,500'],
        expectedEntries: [
          {
            id: 'm3-e4',
            date: '2026-03-21',
            periodId: '2026-03',
            sourceDocId: 'm3-doc4',
            description: 'Paid March technician wages (weeks 1–3)',
            cashFlowTag: 'operating',
            lines: [
              { account: '6000', debit: dollars(1500), credit: 0 },
              { account: '1000', debit: 0, credit: dollars(1500) },
            ],
          },
        ],
        hint: 'Debit Salaries & Wages Expense $1,500; Credit Cash $1,500.',
      },
      {
        id: 'm3-doc5',
        date: '2026-03-31',
        docType: 'adjustment_memo',
        title: 'Month-End Adjustment · Final Week Unpaid Wages',
        counterparty: 'Shop Technician',
        summary: 'Technician earned $500 during March 24–31; payday is April 4.',
        facts: ['Earned in March: $500', 'Paid in April: $500 (unpaid at March 31)'],
        isAdjustment: true,
        expectedEntries: [
          {
            id: 'm3-e5',
            date: '2026-03-31',
            periodId: '2026-03',
            sourceDocId: 'm3-doc5',
            description: 'Accrued final week of March wages',
            isAdjustment: true,
            lines: [
              { account: '6000', debit: dollars(500), credit: 0 },
              { account: '2100', debit: 0, credit: dollars(500) },
            ],
          },
        ],
        hint: 'Debit Salaries & Wages Expense $500; Credit Accrued Expenses $500.',
      },
      {
        id: 'm3-doc6',
        date: '2026-03-31',
        docType: 'adjustment_memo',
        title: 'Month-End Adjustment · One Month Insurance Used',
        counterparty: 'Sentinel Insurance',
        summary: 'One month (March) of the 3-month $900 insurance policy has expired ($300).',
        facts: ['Expired insurance for March: $300'],
        isAdjustment: true,
        expectedEntries: [
          {
            id: 'm3-e6',
            date: '2026-03-31',
            periodId: '2026-03',
            sourceDocId: 'm3-doc6',
            description: 'Recognized March portion of prepaid insurance',
            isAdjustment: true,
            lines: [
              { account: '6100', debit: dollars(300), credit: 0 },
              { account: '1300', debit: 0, credit: dollars(300) },
            ],
          },
        ],
        hint: 'Debit Rent & Repairs Expense $300; Credit Prepaid Expenses $300.',
      },
    ],
  },
  {
    chapterNumber: 4,
    periodId: '2026-04',
    periodLabel: 'April 2026',
    title: 'Month 4 · April Close (Debt, CapEx, Depreciation & Deferred Rev · 7 Events)',
    complicationSummary:
      'Borrows a bank loan to buy testing equipment, settles March accrued wages, sells an annual support contract upfront, and records monthly depreciation & interest.',
    assumptions: 'Equipment depreciates straight-line over 50 months ($200/month, $0 salvage). Loan interest is 6% annual (0.5%/month = $60/month). Ignore taxes.',
    defaultOpeningBalances: {
      '1000': dollars(5750),
      '1200': dollars(600),
      '1300': dollars(600),
      '2100': dollars(500),
      '3000': dollars(6800),
      '3200': dollars(-350),
    },
    documents: [
      {
        id: 'm4-doc1',
        date: '2026-04-01',
        docType: 'loan_terms',
        title: 'Bank Term Loan · $12,000 Proceeds',
        counterparty: 'First Harbor Bank',
        summary: 'Borrowed $12,000 cash at 6% annual interest (0.5%/month = $60/month), interest paid quarterly.',
        facts: ['Cash received Apr 1: $12,000', 'Principal owed: $12,000 (Long-Term Debt)'],
        expectedEntries: [
          {
            id: 'm4-e1',
            date: '2026-04-01',
            periodId: '2026-04',
            sourceDocId: 'm4-doc1',
            description: 'Borrowed $12,000 bank term loan',
            cashFlowTag: 'financing',
            lines: [
              { account: '1000', debit: dollars(12000), credit: 0 },
              { account: '2500', debit: 0, credit: dollars(12000) },
            ],
          },
        ],
        hint: 'Debit Cash $12,000; Credit Long-Term Debt $12,000 (Financing inflow, NOT revenue!).',
      },
      {
        id: 'm4-doc2',
        date: '2026-04-01',
        docType: 'equipment_purchase',
        title: 'Equipment Invoice · Diagnostic Refurb Bench',
        counterparty: 'Apex Test Systems',
        summary: 'Purchased diagnostic bench for $10,000 cash. Placed in service April 1 (50-month life = $200/month depreciation).',
        facts: ['Cash paid Apr 1: $10,000', 'Capitalized PP&E (Investing outflow)'],
        expectedEntries: [
          {
            id: 'm4-e2',
            date: '2026-04-01',
            periodId: '2026-04',
            sourceDocId: 'm4-doc2',
            description: 'Purchased diagnostic refurb bench (CapEx)',
            cashFlowTag: 'investing',
            lines: [
              { account: '1500', debit: dollars(10000), credit: 0 },
              { account: '1000', debit: 0, credit: dollars(10000) },
            ],
          },
        ],
        hint: 'Debit PP&E $10,000; Credit Cash $10,000 (Investing cash flow).',
      },
      {
        id: 'm4-doc3',
        date: '2026-04-04',
        docType: 'payroll_record',
        title: 'Settled March Accrued Wages',
        counterparty: 'Shop Technician',
        summary: 'Paid $500 cash on April 4 for the final week of March wages already accrued at March 31.',
        facts: ['Cash paid Apr 4: $500', 'Clears Accrued Expenses from March 31 (zero new expense!)'],
        expectedEntries: [
          {
            id: 'm4-e3',
            date: '2026-04-04',
            periodId: '2026-04',
            sourceDocId: 'm4-doc3',
            description: 'Paid March accrued wages',
            cashFlowTag: 'operating',
            lines: [
              { account: '2100', debit: dollars(500), credit: 0 },
              { account: '1000', debit: 0, credit: dollars(500) },
            ],
          },
        ],
        hint: 'Debit Accrued Expenses $500; Credit Cash $500 (do NOT double-count Wages Expense!).',
      },
      {
        id: 'm4-doc4',
        date: '2026-04-05',
        docType: 'bank_receipt',
        title: 'Annual Corporate Support Contract (Cash Upfront)',
        counterparty: 'Northwind Legal',
        summary: 'Collected $1,200 cash upfront for 12 months of laptop support starting April 1 ($100/month).',
        facts: ['Cash received upfront: $1,200', 'Initial entry: Deferred Revenue liability'],
        expectedEntries: [
          {
            id: 'm4-e4',
            date: '2026-04-05',
            periodId: '2026-04',
            sourceDocId: 'm4-doc4',
            description: 'Collected upfront annual support contract',
            cashFlowTag: 'operating',
            lines: [
              { account: '1000', debit: dollars(1200), credit: 0 },
              { account: '2200', debit: 0, credit: dollars(1200) },
            ],
          },
        ],
        commonTrapLabel: 'Common mistake: Recognize all $1,200 as immediate revenue',
        commonTrapEntries: [
          {
            id: 'm4-e4-trap',
            date: '2026-04-05',
            periodId: '2026-04',
            sourceDocId: 'm4-doc4',
            description: 'Booked annual deposit as immediate Revenue (Trap)',
            cashFlowTag: 'operating',
            lines: [
              { account: '1000', debit: dollars(1200), credit: 0 },
              { account: '4100', debit: 0, credit: dollars(1200) },
            ],
          },
        ],
        hint: 'Book upfront cash to Deferred Revenue ($1,200), then recognize 1 month ($100) as Service Revenue at month-end.',
      },
      {
        id: 'm4-doc5',
        date: '2026-04-30',
        docType: 'adjustment_memo',
        title: 'Month-End Adjustment · Earned 1 Month Support Revenue',
        counterparty: 'Northwind Legal',
        summary: 'Completed April (1 of 12 months) of Northwind Legal’s support contract ($100 earned).',
        facts: ['Earned April service revenue: $100'],
        isAdjustment: true,
        expectedEntries: [
          {
            id: 'm4-e5',
            date: '2026-04-30',
            periodId: '2026-04',
            sourceDocId: 'm4-doc5',
            description: 'Recognized April portion of Deferred Revenue',
            isAdjustment: true,
            lines: [
              { account: '2200', debit: dollars(100), credit: 0 },
              { account: '4100', debit: 0, credit: dollars(100) },
            ],
          },
        ],
        hint: 'Debit Deferred Revenue $100; Credit Service & Subscription Revenue $100.',
      },
      {
        id: 'm4-doc6',
        date: '2026-04-30',
        docType: 'adjustment_memo',
        title: 'Month-End Adjustment · April Equipment Depreciation',
        counterparty: 'Internal Schedule',
        summary: 'One month of straight-line depreciation on the $10,000 bench ($10,000 ÷ 50 months = $200).',
        facts: ['Non-cash Depreciation Expense: $200'],
        isAdjustment: true,
        expectedEntries: [
          {
            id: 'm4-e6',
            date: '2026-04-30',
            periodId: '2026-04',
            sourceDocId: 'm4-doc6',
            description: 'April straight-line depreciation on diagnostic bench',
            isAdjustment: true,
            lines: [
              { account: '6200', debit: dollars(200), credit: 0 },
              { account: '1550', debit: 0, credit: dollars(200) },
            ],
          },
        ],
        hint: 'Debit Depreciation & Amortization Expense $200; Credit Accumulated Depreciation $200.',
      },
      {
        id: 'm4-doc7',
        date: '2026-04-30',
        docType: 'adjustment_memo',
        title: 'Month-End Adjustment · Accrued April Loan Interest',
        counterparty: 'First Harbor Bank',
        summary: 'One month of interest accrued on $12,000 loan at 6% annual ($60, paid next quarter).',
        facts: ['Interest incurred in April: $60', 'Unpaid at April 30 → Accrued Expenses'],
        isAdjustment: true,
        expectedEntries: [
          {
            id: 'm4-e7',
            date: '2026-04-30',
            periodId: '2026-04',
            sourceDocId: 'm4-doc7',
            description: 'Accrued April interest on bank loan',
            isAdjustment: true,
            lines: [
              { account: '7000', debit: dollars(60), credit: 0 },
              { account: '2100', debit: 0, credit: dollars(60) },
            ],
          },
        ],
        hint: 'Debit Interest Expense $60; Credit Accrued Expenses $60.',
      },
    ],
  },
];

/** Compute canonical multi-month statements verifying exact Month N closing -> Month N+1 opening continuity */
export function runCanonicalCloseSequence(): PeriodFinancialStatements[] {
  const results: PeriodFinancialStatements[] = [];
  let opening: AccountBalances = MONTHLY_CLOSE_CHAPTERS[0].defaultOpeningBalances;

  for (const ch of MONTHLY_CLOSE_CHAPTERS) {
    const entries = ch.documents.flatMap((d) => d.expectedEntries);
    const st = buildPeriodStatements({
      periodId: ch.periodId,
      periodLabel: ch.periodLabel,
      openingBalances: opening,
      entries,
    });
    results.push(st);
    opening = rollOpeningBalances(st);
  }
  return results;
}

/**
 * Evaluate a user's submitted monthly close against the canonical GAAP treatment —
 * explicitly diagnosing "balanced-but-wrong" errors (like expensing inventory on purchase or recognizing deposits as revenue)!
 */
export function evaluateMonthlyClose(params: {
  chapter: MonthlyCloseChapter;
  openingBalances: AccountBalances;
  userEntries: readonly JournalEntry[];
}): CloseEvaluationReport {
  const { chapter, openingBalances, userEntries } = params;
  const expectedEntries = chapter.documents.flatMap((d) => d.expectedEntries);

  const userStatements = buildPeriodStatements({
    periodId: chapter.periodId,
    periodLabel: chapter.periodLabel,
    openingBalances,
    entries: userEntries,
  });

  const expectedStatements = buildPeriodStatements({
    periodId: chapter.periodId,
    periodLabel: chapter.periodLabel,
    openingBalances,
    entries: expectedEntries,
  });

  const issues: CloseDiagnosticIssue[] = [];

  for (const doc of chapter.documents) {
    const uDocEntries = userEntries.filter((e) => e.sourceDocId === doc.id);
    const expSt = buildPeriodStatements({
      periodId: chapter.periodId,
      periodLabel: chapter.periodLabel,
      openingBalances,
      entries: doc.expectedEntries,
    });
    const uSt = buildPeriodStatements({
      periodId: chapter.periodId,
      periodLabel: chapter.periodLabel,
      openingBalances,
      entries: uDocEntries,
    });

    if (uDocEntries.length === 0) {
      issues.push({
        sourceDocId: doc.id,
        documentTitle: doc.title,
        severity: 'error',
        errorPatternTag: doc.isAdjustment ? 'omitted_period_end_adjustment' : 'omitted_source_document',
        headline: `Missing entry for "${doc.title}"`,
        statementSymptom: `Period Net Income is off by ${formatMoney(uSt.incomeStatement.netIncome - expSt.incomeStatement.netIncome)} from this document alone.`,
        explanation: doc.hint,
      });
      continue;
    }

    // Check economic equivalence on ending balances & key I/S lines
    const sameNi = uSt.incomeStatement.netIncome === expSt.incomeStatement.netIncome;
    const sameRev = uSt.incomeStatement.revenue === expSt.incomeStatement.revenue;
    const sameCogs = uSt.incomeStatement.cogs === expSt.incomeStatement.cogs;
    const sameCfo = uSt.cashFlowStatement.cfo === expSt.cashFlowStatement.cfo;
    const sameEndBal = Object.keys({
      ...expSt.balanceSheet.endingBalances,
      ...uSt.balanceSheet.endingBalances,
    }).every(
      (k) =>
        (uSt.balanceSheet.endingBalances[k as keyof AccountBalances] ?? 0) ===
        (expSt.balanceSheet.endingBalances[k as keyof AccountBalances] ?? 0),
    );

    if (sameNi && sameRev && sameCogs && sameCfo && sameEndBal) {
      continue;
    }

    // Detect specific recognizable mistake patterns!
    const uExpensedInv =
      uSt.incomeStatement.cogs > expSt.incomeStatement.cogs &&
      (uSt.balanceSheet.endingBalances['1200'] ?? 0) < (expSt.balanceSheet.endingBalances['1200'] ?? 0);
    const uBookedDepositAsRev =
      uSt.incomeStatement.revenue > expSt.incomeStatement.revenue &&
      (uSt.balanceSheet.endingBalances['2200'] ?? 0) < (expSt.balanceSheet.endingBalances['2200'] ?? 0);
    const uDoubleCountedArRev =
      uSt.incomeStatement.revenue > expSt.incomeStatement.revenue &&
      (uSt.balanceSheet.endingBalances['1100'] ?? 0) > (expSt.balanceSheet.endingBalances['1100'] ?? 0);

    if (uExpensedInv) {
      const gpDiff = expSt.incomeStatement.grossProfit - uSt.incomeStatement.grossProfit;
      issues.push({
        sourceDocId: doc.id,
        documentTitle: doc.title,
        severity: 'error',
        errorPatternTag: 'expensed_inventory_purchase',
        headline: 'Balanced, yet wrong: Inventory purchase was expensed immediately!',
        statementSymptom: `${chapter.periodLabel} Gross Profit is understated by ${formatMoney(gpDiff)} and Ending Inventory is too low by ${formatMoney(gpDiff)}, even though your Balance Sheet balances.`,
        explanation:
          'When you buy laptops for resale, they belong in Inventory (an asset) until delivered to a customer. Edit this entry to Debit Inventory instead of COGS.',
      });
    } else if (uBookedDepositAsRev) {
      const revDiff = uSt.incomeStatement.revenue - expSt.incomeStatement.revenue;
      issues.push({
        sourceDocId: doc.id,
        documentTitle: doc.title,
        severity: 'error',
        errorPatternTag: 'deposit_as_earned_revenue',
        headline: 'Balanced, yet wrong: Customer deposit recognized as immediate revenue!',
        statementSymptom: `${chapter.periodLabel} Revenue & Net Income are overstated by ${formatMoney(revDiff)}, while Deferred Revenue is understated by ${formatMoney(revDiff)}.`,
        explanation:
          'Cash collected before delivering service is a liability (Deferred Revenue), not earned Revenue yet.',
      });
    } else if (uDoubleCountedArRev) {
      const revDiff = uSt.incomeStatement.revenue - expSt.incomeStatement.revenue;
      issues.push({
        sourceDocId: doc.id,
        documentTitle: doc.title,
        severity: 'error',
        errorPatternTag: 'double_counted_revenue_on_collection',
        headline: 'Balanced, yet wrong: Recorded new revenue when collecting cash!',
        statementSymptom: `${chapter.periodLabel} Revenue is overstated by ${formatMoney(revDiff)} and Accounts Receivable failed to decrease by ${formatMoney(revDiff)}.`,
        explanation:
          'Revenue was already earned when the laptop was delivered last month! Collecting cash simply converts Accounts Receivable into Cash.',
      });
    } else {
      issues.push({
        sourceDocId: doc.id,
        documentTitle: doc.title,
        severity: 'error',
        errorPatternTag: 'incorrect_journal_treatment',
        headline: `Entry for "${doc.title}" does not match U.S. GAAP treatment`,
        statementSymptom: `Gross Profit diff: ${formatMoney(uSt.incomeStatement.grossProfit - expSt.incomeStatement.grossProfit)} · Net Income diff: ${formatMoney(uSt.incomeStatement.netIncome - expSt.incomeStatement.netIncome)} · CFO diff: ${formatMoney(uSt.cashFlowStatement.cfo - expSt.cashFlowStatement.cfo)}.`,
        explanation: doc.hint,
      });
    }
  }

  return {
    isPerfect:
      issues.length === 0 &&
      userStatements.balanceSheet.isBalanced &&
      userStatements.cashFlowStatement.reconcilesToBalanceSheet,
    balanceSheetBalanced: userStatements.balanceSheet.isBalanced,
    cashReconciles: userStatements.cashFlowStatement.reconcilesToBalanceSheet,
    userStatements,
    expectedStatements,
    issues,
  };
}
