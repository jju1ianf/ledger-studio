import {
  AccountBalances,
  JournalEntry,
  PeriodFinancialStatements,
  buildPeriodStatements,
  rollOpeningBalances,
} from './ledger.js';
import { dollars } from './money.js';

export interface FirstSaleCaseResult {
  companyName: string;
  openingBalances: AccountBalances;
  january: PeriodFinancialStatements;
  february: PeriodFinancialStatements;
}

/** Opening balances for Northstar Refurb Co. on Jan 1: $1,000 cash + $600 laptop inventory = $1,600 owner's equity */
export const FIRST_SALE_OPENING_BALANCES: AccountBalances = {
  '1000': dollars(1000),
  '1200': dollars(600),
  '3000': dollars(1600),
};

/**
 * Acceptance Case A: Full credit sale on Jan 28 ($900 price, $600 cost), collected in full in February.
 * Derived directly from the shared double-entry engine!
 */
export function buildFirstSaleTwoMonthCase(): FirstSaleCaseResult {
  const janEntries: JournalEntry[] = [
    {
      id: 'fs-jan-sale',
      date: '2026-01-28',
      periodId: '2026-01',
      description: 'Delivered 1 refurbished laptop to customer on credit ($900 due in February)',
      lines: [
        { account: '1100', debit: dollars(900), credit: 0, memo: 'Customer owes $900 (Accounts Receivable)' },
        { account: '4000', debit: 0, credit: dollars(900), memo: 'Earned $900 revenue on delivery' },
      ],
    },
    {
      id: 'fs-jan-cogs',
      date: '2026-01-28',
      periodId: '2026-01',
      description: 'Matched cost of delivered laptop leaving inventory ($600)',
      lines: [
        { account: '5000', debit: dollars(600), credit: 0, memo: 'Cost of Goods Sold ($600 laptop)' },
        { account: '1200', debit: 0, credit: dollars(600), memo: 'Laptop leaves shelf (Inventory −$600)' },
      ],
    },
  ];

  const january = buildPeriodStatements({
    periodId: '2026-01',
    periodLabel: 'January 2026',
    openingBalances: FIRST_SALE_OPENING_BALANCES,
    entries: janEntries,
  });

  const febOpening = rollOpeningBalances(january);
  const febEntries: JournalEntry[] = [
    {
      id: 'fs-feb-collect',
      date: '2026-02-14',
      periodId: '2026-02',
      description: 'Customer paid $900 cash for the January laptop invoice',
      cashFlowTag: 'operating',
      lines: [
        { account: '1000', debit: dollars(900), credit: 0, memo: 'Collected $900 cash' },
        { account: '1100', debit: 0, credit: dollars(900), memo: 'Cleared Accounts Receivable' },
      ],
    },
  ];

  const february = buildPeriodStatements({
    periodId: '2026-02',
    periodLabel: 'February 2026',
    openingBalances: febOpening,
    entries: febEntries,
  });

  return {
    companyName: 'Northstar Refurb Co.',
    openingBalances: FIRST_SALE_OPENING_BALANCES,
    january,
    february,
  };
}

/**
 * Acceptance Case B (Fresh Variation): Customer pays HALF ($450) on delivery in January and HALF ($450) in February.
 * January profit is STILL $300, and operating cash flow is $450 in January and $450 in February!
 */
export function buildHalfUpfrontSaleCase(): FirstSaleCaseResult {
  const janEntries: JournalEntry[] = [
    {
      id: 'half-jan-sale',
      date: '2026-01-28',
      periodId: '2026-01',
      description: 'Delivered laptop for $900: $450 cash on delivery + $450 due in February',
      cashFlowTag: 'operating',
      lines: [
        { account: '1000', debit: dollars(450), credit: 0, memo: 'Half paid in cash on delivery' },
        { account: '1100', debit: dollars(450), credit: 0, memo: 'Remaining $450 owed in February (AR)' },
        { account: '4000', debit: 0, credit: dollars(900), memo: 'Full $900 revenue earned on delivery' },
      ],
    },
    {
      id: 'half-jan-cogs',
      date: '2026-01-28',
      periodId: '2026-01',
      description: 'Matched cost of delivered laptop leaving inventory ($600)',
      lines: [
        { account: '5000', debit: dollars(600), credit: 0 },
        { account: '1200', debit: 0, credit: dollars(600) },
      ],
    },
  ];

  const january = buildPeriodStatements({
    periodId: '2026-01',
    periodLabel: 'January 2026',
    openingBalances: FIRST_SALE_OPENING_BALANCES,
    entries: janEntries,
  });

  const febOpening = rollOpeningBalances(january);
  const febEntries: JournalEntry[] = [
    {
      id: 'half-feb-collect',
      date: '2026-02-14',
      periodId: '2026-02',
      description: 'Customer paid remaining $450 balance in February',
      cashFlowTag: 'operating',
      lines: [
        { account: '1000', debit: dollars(450), credit: 0 },
        { account: '1100', debit: 0, credit: dollars(450) },
      ],
    },
  ];

  const february = buildPeriodStatements({
    periodId: '2026-02',
    periodLabel: 'February 2026',
    openingBalances: febOpening,
    entries: febEntries,
  });

  return {
    companyName: 'Northstar Refurb Co.',
    openingBalances: FIRST_SALE_OPENING_BALANCES,
    january,
    february,
  };
}
