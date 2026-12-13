import { CourseTopicId } from './guidedTransactions.js';

export interface AnalystCaseTableRow {
  label: string;
  section: 'Income Statement' | 'Balance Sheet' | 'Cash Flow';
  p1: string;
  p2: string;
  p3?: string;
  highlightKey?: string;
}

export interface AnalystCase {
  id: string;
  topic: CourseTopicId;
  companyName: string;
  title: string;
  subtitle: string;
  assumptions: string;
  periodHeaders: string[];
  tableRows: AnalystCaseTableRow[];
  /** Step 1: Identify relevant lines & exact numerical calculation */
  calcPrompt: string;
  calcUnit: string;
  expectedCalcNumber: number;
  calcTolerance: number;
  calcFormulaExplanation: string;
  /** Step 2: Propose explanation(s) — MULTIPLE supported hypotheses accepted! */
  hypothesisPrompt: string;
  hypotheses: {
    id: string;
    label: string;
    isSupportedByStatements: boolean;
    feedback: string;
  }[];
  /** Step 3: Pick best additional disclosure to distinguish competing explanations */
  disclosurePrompt: string;
  disclosureOptions: {
    id: string;
    label: string;
    isBest: boolean;
    feedback: string;
  }[];
  /** Step 4: Reveal fictional footnote / aging schedule & update interpretation */
  revealedFootnoteTitle: string;
  revealedFootnoteBody: string[];
  revealedFootnoteTable?: { col1: string; col2: string; col3: string }[];
  updateQuestion: string;
  updateOptions: { id: string; label: string; isBest: boolean; feedback: string }[];
  workedInterpretation: string;
}

export const ANALYST_CASES: readonly AnalystCase[] = [
  {
    id: 'case_profit_up_cash_down',
    topic: 'cash_flow',
    companyName: 'Crestline Commercial Hardware ($ in millions)',
    title: 'Case 1 · Profit Rises While Operating Cash Flow Falls',
    subtitle: 'Revenue and Net Income climb nicely across two years, yet Operating Cash Flow drops sharply.',
    assumptions: '365-day year. Ignore minor other working-capital items.',
    periodHeaders: ['FY 2024', 'FY 2025'],
    tableRows: [
      { label: 'Revenue', section: 'Income Statement', p1: '$100.0', p2: '$120.0' },
      { label: 'Net Income', section: 'Income Statement', p1: '$12.0', p2: '$16.0' },
      { label: 'Accounts Receivable (Ending)', section: 'Balance Sheet', p1: '$16.0', p2: '$34.0', highlightKey: 'ar' },
      { label: 'Inventory (Ending)', section: 'Balance Sheet', p1: '$14.0', p2: '$18.0', highlightKey: 'inv' },
      { label: 'Cash Flow from Operations', section: 'Cash Flow', p1: '$13.0', p2: '$3.0', highlightKey: 'cfo' },
    ],
    calcPrompt:
      'Quantify the exact dollar cash drag from the increase in Accounts Receivable alone in FY 2025 (enter positive number in $ millions, e.g. 18):',
    calcUnit: '$M',
    expectedCalcNumber: 18,
    calcTolerance: 0.2,
    calcFormulaExplanation:
      'Ending AR jumped from $16.0M to $34.0M — an increase of $18.0M, which subtracts $18.0M from Operating Cash Flow!',
    hypothesisPrompt:
      'Based ONLY on the financial statements above, which explanations could plausibly explain the +$18M AR surge? (Notice: more than one explanation fits the numbers alone!)',
    hypotheses: [
      {
        id: 'slower_collections',
        label: 'Customers are paying more slowly / credit quality deteriorated',
        isSupportedByStatements: true,
        feedback: 'Supported! Rising AR relative to sales (DSO jumped from 58 to 103 days) is a classic symptom of slower collections.',
      },
      {
        id: 'late_q4_sales',
        label: 'Heavy late-Q4 shipments haven’t reached their Net-30/60 due dates yet',
        isSupportedByStatements: true,
        feedback: 'Also supported! Healthy back-end loaded Q4 sales naturally inflate year-end AR even with normal collections.',
      },
      {
        id: 'looser_terms',
        label: 'Management extended payment terms (e.g., Net-30 to Net-90) to win volume',
        isSupportedByStatements: true,
        feedback: 'Also supported! Looser payment terms lift reported revenue immediately while delaying cash collection.',
      },
      {
        id: 'debt_repaid',
        label: 'The company paid off a bank loan in Q4',
        isSupportedByStatements: false,
        feedback: 'Not supported — paying off debt is a Financing cash outflow and does not raise Accounts Receivable or lower CFO.',
      },
    ],
    disclosurePrompt: 'Which additional disclosure would BEST distinguish between healthy late-Q4 shipments and deteriorating collections?',
    disclosureOptions: [
      {
        id: 'ar_aging',
        label: 'Accounts Receivable aging schedule (Current vs. >60 / >90 days past due) & credit-terms footnote',
        isBest: true,
        feedback: 'Exactly! An AR aging schedule immediately separates current/unmatured Q4 invoices from genuinely past-due receivables.',
      },
      {
        id: 'ppe_schedule',
        label: 'PP&E useful-life depreciation table',
        isBest: false,
        feedback: 'Depreciation schedules won’t tell you why customers haven’t paid their invoices.',
      },
    ],
    revealedFootnoteTitle: 'Fictional Footnote 4 · Accounts Receivable Aging & Management Comment',
    revealedFootnoteBody: [
      'Management notes: “During Q3–Q4 FY 2025, we extended payment terms from Net-30 to Net-90 for two regional distributors to capture market share. Additionally, one distributor accounting for $6.5M of receivables entered restructuring in December.”',
    ],
    revealedFootnoteTable: [
      { col1: 'Current (Not Yet Due)', col2: '$14.5M (FY24)', col3: '$21.5M (FY25)' },
      { col1: '1–60 Days Past Due', col2: '$1.1M (FY24)', col3: '$5.5M (FY25)' },
      { col1: '> 90 Days Past Due', col2: '$0.4M (FY24)', col3: '$7.0M (FY25)' },
    ],
    updateQuestion: 'After reading Footnote 4, how should you update your analyst view?',
    updateOptions: [
      {
        id: 'both_terms_and_credit',
        label: 'Both looser terms (Net-90) AND real credit stress ($7.0M >90 days past due, distressed customer) drove the AR spike — check whether the Bad Debt Allowance is understated.',
        isBest: true,
        feedback: 'Sharp analyst update! The statements alone couldn’t distinguish late-Q4 demand from credit stress — the aging schedule proves real collectibility risk alongside looser terms.',
      },
      {
        id: 'pure_growth',
        label: 'Pure healthy Q4 growth — ignore the AR increase.',
        isBest: false,
        feedback: 'Look at the >90 days past-due line jumping from $0.4M to $7.0M with a customer in restructuring!',
      },
    ],
    workedInterpretation:
      'Statements establish WHAT happened (CFO fell −$10M because AR consumed $18M of cash). Footnotes establish WHY (extended Net-90 terms + a distressed $6.5M distributor). Always ask: how much of that $16M Net Income will truly convert to cash?',
  },
  {
    id: 'case_saas_upfront_cash',
    topic: 'liabilities_equity',
    companyName: 'HarborCloud Software ($ in millions)',
    title: 'Case 2 · Subscription Business Collecting a Year of Cash Upfront',
    subtitle: 'Operating Cash Flow is more than 3× Net Income. Is this “hidden profitability” or upfront billing timing?',
    assumptions: 'Annual contracts billed 100% upfront in cash; revenue recognized ratably over 12 months.',
    periodHeaders: ['FY 2024', 'FY 2025'],
    tableRows: [
      { label: 'Subscription Revenue', section: 'Income Statement', p1: '$40.0', p2: '$56.0' },
      { label: 'Net Income', section: 'Income Statement', p1: '$4.0', p2: '$6.0' },
      { label: 'Deferred Revenue (Ending)', section: 'Balance Sheet', p1: '$20.0', p2: '$34.0', highlightKey: 'def' },
      { label: 'Cash Flow from Operations', section: 'Cash Flow', p1: '$11.0', p2: '$21.0', highlightKey: 'cfo' },
    ],
    calcPrompt:
      'Compute total implied FY 2025 Billings (Revenue + Change in Deferred Revenue, in $ millions):',
    calcUnit: '$M',
    expectedCalcNumber: 70,
    calcTolerance: 0.2,
    calcFormulaExplanation:
      'Billings = Revenue ($56.0M) + ΔDeferred Revenue ($34.0M − $20.0M = +$14.0M) = $70.0M! That +$14M Deferred Revenue inflow explains why CFO ($21M) vastly exceeds Net Income ($6M).',
    hypothesisPrompt: 'Why is HarborCloud’s CFO ($21M) so much higher than Net Income ($6M)?',
    hypotheses: [
      {
        id: 'upfront_annual_growth',
        label: 'Fast growth in annual upfront contracts added +$14M of Deferred Revenue cash ahead of revenue recognition',
        isSupportedByStatements: true,
        feedback: 'Supported! Growing SaaS firms that bill annually upfront enjoy negative working capital (customers finance their growth).',
      },
      {
        id: 'multiyear_prepay',
        label: 'Management offered discounts to pull forward multi-year prepayments in FY 2025',
        isSupportedByStatements: true,
        feedback: 'Also plausible! Pulling forward 2- or 3-year cash prepayments spikes CFO temporarily without raising recurring annual run-rate.',
      },
      {
        id: 'low_cogs',
        label: 'Zero cost of goods sold automatically makes CFO exceed Net Income',
        isSupportedByStatements: false,
        feedback: 'High gross margins lift both Net Income and CFO equally; the gap between CFO and NI comes from Deferred Revenue (+$14M) and non-cash items.',
      },
    ],
    disclosurePrompt: 'Which disclosure best tests whether the +$14M Deferred Revenue boost is sustainable annual growth vs. one-time multi-year discounting?',
    disclosureOptions: [
      {
        id: 'def_rev_duration',
        label: 'Deferred Revenue footnote breaking down Current (<12 mo) vs. Long-Term (>12 mo) contract duration & billing terms',
        isBest: true,
        feedback: 'Spot on! Checking contract duration and long-term deferred revenue reveals whether cash came from true ARR growth or pulled-forward multi-year deals.',
      },
      {
        id: 'interest_note',
        label: 'Debt maturity schedule',
        isBest: false,
        feedback: 'Debt maturity doesn’t explain customer billing duration.',
      },
    ],
    revealedFootnoteTitle: 'Fictional Footnote 7 · Deferred Revenue & Billing Duration',
    revealedFootnoteBody: [
      '“100% of Deferred Revenue at FY 2025 end ($34.0M) is Current and will be recognized within 12 months. Average contract billing duration remained unchanged at 1.0 years, with 118% net dollar retention.”',
    ],
    updateQuestion: 'What does Footnote 7 tell you about HarborCloud’s cash conversion?',
    updateOptions: [
      {
        id: 'healthy_negative_wc',
        label: 'High-quality growth: negative working capital is driven by recurring 1-year billings — though if growth ever slows, the +$14M working-capital tailwind will shrink.',
        isBest: true,
        feedback: 'Nuanced analyst insight! Upfront cash is genuinely valuable, AND you must remember that Deferred Revenue cash boosts slow down whenever billings growth decelerates.',
      },
      {
        id: 'permanent_3x',
        label: 'CFO will stay 3.5× Net Income forever even if growth drops to 0%.',
        isBest: false,
        feedback: 'If growth drops to 0%, ΔDeferred Revenue becomes $0 and CFO converges right back toward Net Income!',
      },
    ],
    workedInterpretation:
      'In subscription businesses, ΔDeferred Revenue is a cash tailwind while growing and a cash headwind if billings ever contract. Always pair CFO with Billings and contract duration.',
  },
  {
    id: 'case_margin_up_inv_surge',
    topic: 'assets_wc',
    companyName: 'Vanguard Industrial Distribution ($ in millions)',
    title: 'Case 3 · Higher Gross Margin While Inventory Grows Faster Than Sales',
    subtitle: 'Gross margin expanded by 300 bps, yet Ending Inventory jumped +60% on only +10% revenue growth.',
    assumptions: '365-day year. Perpetual inventory accounting.',
    periodHeaders: ['FY 2024', 'FY 2025'],
    tableRows: [
      { label: 'Revenue', section: 'Income Statement', p1: '$200.0', p2: '$220.0' },
      { label: 'Cost of Goods Sold', section: 'Income Statement', p1: '$140.0', p2: '$147.4' },
      { label: 'Gross Profit (Margin)', section: 'Income Statement', p1: '$60.0 (30.0%)', p2: '$72.6 (33.0%)', highlightKey: 'gm' },
      { label: 'Ending Inventory', section: 'Balance Sheet', p1: '$30.0', p2: '$48.0', highlightKey: 'inv' },
      { label: 'Cash Flow from Operations', section: 'Cash Flow', p1: '$22.0', p2: '$8.0' },
    ],
    calcPrompt: 'Calculate FY 2025 Days Inventory Outstanding (DIO = Ending Inventory ÷ COGS × 365, rounded to nearest whole day):',
    calcUnit: 'days',
    expectedCalcNumber: 119,
    calcTolerance: 1.5,
    calcFormulaExplanation:
      'FY 2025 DIO = ($48.0M ÷ $147.4M) × 365 = 118.9 ≈ 119 days (up sharply from 78 days in FY 2024!).',
    hypothesisPrompt: 'Which explanations are consistent with rising Gross Margin alongside a +60% jump in Inventory?',
    hypotheses: [
      {
        id: 'prebuy_supply',
        label: 'Strategic pre-buying of discounted components ahead of expected tariffs or demand',
        isSupportedByStatements: true,
        feedback: 'Supported! Buying ahead of price increases can temporarily lift inventory before those units ship.',
      },
      {
        id: 'overproduction_obsolescence',
        label: 'Slow-moving/obsolete stock piling up without write-downs (or fixed overhead absorbed into inventory)',
        isSupportedByStatements: true,
        feedback: 'Also supported! Delaying obsolescence write-downs or capitalizing fixed factory overhead into unsold inventory keeps gross margin artificially high in the short run.',
      },
      {
        id: 'dividend_cut',
        label: 'Cutting the shareholder dividend caused inventory to rise',
        isSupportedByStatements: false,
        feedback: 'Dividends affect Financing Cash Flows and Retained Earnings, not Inventory or Gross Margin.',
      },
    ],
    disclosurePrompt: 'Which disclosure best separates strategic pre-buying from slow-moving/obsolete inventory?',
    disclosureOptions: [
      {
        id: 'inv_mix',
        label: 'Inventory footnote showing Raw Materials vs. Finished Goods mix, obsolescence reserves, & purchase commitments',
        isBest: true,
        feedback: 'Exactly! Rising Raw Materials ahead of orders looks very different from piling-up Finished Goods with flat obsolescence reserves.',
      },
      {
        id: 'eps_note',
        label: 'Diluted share count reconciliation',
        isBest: false,
        feedback: 'Share count does not explain inventory composition.',
      },
    ],
    revealedFootnoteTitle: 'Fictional Footnote 6 · Inventory Composition & Reserve Roll-Forward',
    revealedFootnoteBody: [
      '“Finished Goods rose from $18M to $36M (+100%) while Raw Materials stayed flat at $12M. Inventory obsolescence reserve remained $0.5M despite $11M of prior-generation SKUs showing zero shipments over the past 6 months.”',
    ],
    updateQuestion: 'What is the key risk revealed by Footnote 6?',
    updateOptions: [
      {
        id: 'writedown_risk',
        label: 'Future Gross Margin cliff: $11M of stagnant finished goods likely requires a markdown/write-down into COGS soon.',
        isBest: true,
        feedback: 'Great catch! That 300 bps gross margin expansion is fragile if unrecorded obsolescence forces a write-down next year.',
      },
      {
        id: 'strong_demand',
        label: 'Unprecedented customer demand for prior-generation SKUs.',
        isBest: false,
        feedback: 'Zero shipments in 6 months indicates stagnant inventory, not surging demand.',
      },
    ],
    workedInterpretation:
      'Rising gross margin paired with surging DIO (+41 days) is a classic forensic checklist item. Always inspect Finished Goods vs. Raw Materials and inventory reserves.',
  },
  {
    id: 'case_same_ebitda_diff_capex',
    topic: 'analysis',
    companyName: 'Atlas Fleet Rentals vs. Beacon Freight Broker ($ in millions)',
    title: 'Case 4 · Identical $10M EBITDA, Very Different Cash Economics',
    subtitle: 'Both companies report $10.0M EBITDA and trade at 8× EBITDA — yet one generates nearly 4× the Free Cash Flow.',
    assumptions: 'Zero debt, zero working-capital change, $1.0M cash taxes each.',
    periodHeaders: ['Atlas Fleet', 'Beacon Broker'],
    tableRows: [
      { label: 'EBITDA', section: 'Income Statement', p1: '$10.0', p2: '$10.0', highlightKey: 'ebitda' },
      { label: 'Depreciation & Amortization', section: 'Income Statement', p1: '($6.5)', p2: '($1.0)' },
      { label: 'Operating Income (EBIT)', section: 'Income Statement', p1: '$3.5', p2: '$9.0' },
      { label: 'Cash Flow from Operations', section: 'Cash Flow', p1: '$9.0', p2: '$9.0' },
      { label: 'Capital Expenditures (CapEx)', section: 'Cash Flow', p1: '($7.0)', p2: '($1.5)', highlightKey: 'capex' },
    ],
    calcPrompt: 'Compute Free Cash Flow (CFO − CapEx) for Atlas Fleet (in $ millions):',
    calcUnit: '$M',
    expectedCalcNumber: 2,
    calcTolerance: 0.1,
    calcFormulaExplanation:
      'Atlas Free Cash Flow = $9.0M CFO − $7.0M CapEx = $2.0M! Compare that with Beacon Broker: $9.0M − $1.5M = $7.5M (3.75× higher FCF on the exact same $10M EBITDA!).',
    hypothesisPrompt: 'Why can EBITDA be misleading when comparing Atlas Fleet and Beacon Broker?',
    hypotheses: [
      {
        id: 'maint_capex',
        label: 'EBITDA ignores ongoing CapEx needed to replace depreciating physical equipment',
        isSupportedByStatements: true,
        feedback: 'Exactly! For capital-intensive businesses, Depreciation is a real economic proxy for recurring fleet replacement CapEx.',
      },
      {
        id: 'growth_capex_possible',
        label: 'Part of Atlas’s $7.0M CapEx could be one-time growth expansion rather than maintenance',
        isSupportedByStatements: true,
        feedback: 'Important nuance! Statements show total CapEx ($7M) — you need management disclosure to split Maintenance CapEx from Growth CapEx.',
      },
      {
        id: 'same_value',
        label: 'Identical EBITDA means both businesses are worth the exact same multiple.',
        isSupportedByStatements: false,
        feedback: 'A dollar of capital-light EBITDA converts to far more Free Cash Flow than a dollar of capital-heavy EBITDA.',
      },
    ],
    disclosurePrompt: 'Which disclosure best clarifies Atlas Fleet’s true steady-state Free Cash Flow?',
    disclosureOptions: [
      {
        id: 'maint_vs_growth',
        label: 'PP&E & CapEx footnote separating Maintenance (fleet replacement) CapEx from Growth CapEx',
        isBest: true,
        feedback: 'Spot on! If $6.5M of Atlas’s $7.0M CapEx is mandatory fleet replacement, its steady-state FCF is only ~$2.5M.',
      },
      {
        id: 'sbc_note',
        label: 'Stock-based compensation vesting schedule',
        isBest: false,
        feedback: 'SBC doesn’t explain the $7.0M PP&E CapEx outflow.',
      },
    ],
    revealedFootnoteTitle: 'Fictional Footnote 9 · Fleet Capital Expenditures',
    revealedFootnoteBody: [
      '“Of Atlas Fleet’s $7.0M FY 2025 capital expenditures, $6.4M replaced retired trucks with flat total fleet size (Maintenance CapEx) and $0.6M expanded depot software.”',
    ],
    updateQuestion: 'At an identical $80M Enterprise Value (8× EBITDA for both), what is each company’s implied Free Cash Flow multiple (EV ÷ FCF)?',
    updateOptions: [
      {
        id: '40x_vs_10_7x',
        label: 'Atlas is 40.0× FCF ($80M ÷ $2.0M) while Beacon is 10.7× FCF ($80M ÷ $7.5M) — Beacon is dramatically cheaper on cash flow!',
        isBest: true,
        feedback: 'That is why investment analysts bridge EBITDA → EBIT → CFO → Free Cash Flow before trusting headline EV/EBITDA multiples!',
      },
      {
        id: 'both_8x',
        label: 'Both are 8× cash flow because both have $10M EBITDA.',
        isBest: false,
        feedback: 'EBITDA excludes the $6.4M of real recurring truck replacement cash leaving Atlas every year.',
      },
    ],
    workedInterpretation:
      'EBITDA is an intermediate operating subtotal, NOT cash flow. Always check CapEx intensity and Maintenance vs. Growth CapEx.',
  },
];
