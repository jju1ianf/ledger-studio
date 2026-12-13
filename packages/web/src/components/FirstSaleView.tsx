import React, { useEffect, useMemo, useState } from 'react';
import {
  buildFirstSaleTwoMonthCase,
  buildHalfUpfrontSaleCase,
  dollars,
  parseDollarInput,
} from '@ledger-studio/accounting-engine';
import { ArrowRight, CheckCircle2, PackageCheck, RefreshCw } from 'lucide-react';
import { api } from '../api';
import { Term } from './GlossaryTerm';
import { ThreeStatementsBoard } from './ThreeStatementsBoard';

interface FirstSaleViewProps {
  initialStep?: number;
  onMilestoneUnlocked: () => void;
  onGoToCloseMonth1: () => void;
  onGoToGuided: () => void;
}

export const FirstSaleView: React.FC<FirstSaleViewProps> = ({
  initialStep = 0,
  onMilestoneUnlocked,
  onGoToCloseMonth1,
  onGoToGuided,
}) => {
  const fullCreditCase = useMemo(() => buildFirstSaleTwoMonthCase(), []);
  const halfUpfrontCase = useMemo(() => buildHalfUpfrontSaleCase(), []);

  // Steps: 0=Jan Q1..Q3, 1=Jan 3-Statements + CFO Expansion, 2=Feb Predict & Reveal, 3=Fresh Half-Upfront ($450/$450)
  const [stage, setStage] = useState<number>(initialStep);

  // Stage 0: Three sequential questions (one at a time!)
  const [janQIndex, setJanQIndex] = useState<0 | 1 | 2>(0);
  const [revInput, setRevInput] = useState('');
  const [revFeedback, setRevFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [profitInput, setProfitInput] = useState('');
  const [profitFeedback, setProfitFeedback] = useState<{ ok: boolean; showShelf: boolean; msg: string } | null>(null);
  const [cashInput, setCashInput] = useState('');
  const [cashFeedback, setCashFeedback] = useState<{ ok: boolean; showTerms: boolean; msg: string } | null>(null);

  // Stage 2: February prediction inputs
  const [febRevInput, setFebRevInput] = useState('');
  const [febProfitInput, setFebProfitInput] = useState('');
  const [febCfoInput, setFebCfoInput] = useState('');
  const [febChecked, setFebChecked] = useState(false);
  const [febFeedback, setFebFeedback] = useState<string[]>([]);

  // Stage 3: Half-upfront fresh variation ($450 Jan / $450 Feb)
  const [halfJanRev, setHalfJanRev] = useState('');
  const [halfJanProfit, setHalfJanProfit] = useState('');
  const [halfJanCfo, setHalfJanCfo] = useState('');
  const [halfFebProfit, setHalfFebProfit] = useState('');
  const [halfFebCfo, setHalfFebCfo] = useState('');
  const [halfChecked, setHalfChecked] = useState(false);
  const [halfPerfect, setHalfPerfect] = useState(false);
  const [halfFeedback, setHalfFeedback] = useState<string[]>([]);

  useEffect(() => {
    api
      .updateResume({
        hasStarted: true,
        section: 'first_sale',
        label: `First Sale · Stage ${stage + 1} of 4`,
        stateJson: { stage },
      })
      .catch(() => {});
  }, [stage]);

  const checkJanRev = () => {
    const c = parseDollarInput(revInput);
    if (c === dollars(900)) {
      setRevFeedback({ ok: true, msg: 'Correct! Delivering the laptop on January 28 earns $900 of Revenue in January under accrual accounting.' });
      setJanQIndex(1);
    } else {
      setRevFeedback({ ok: false, msg: 'Look at the sale price agreed when the laptop was delivered on January 28 ($900). Try entering 900.' });
    }
  };

  const checkJanProfit = () => {
    const c = parseDollarInput(profitInput);
    if (c === dollars(300)) {
      setProfitFeedback({
        ok: true,
        showShelf: false,
        msg: 'Spot on! $900 Revenue minus the $600 Cost of Goods Sold (the laptop leaving the shelf) = $300 profit.',
      });
      setJanQIndex(2);
    } else if (c === dollars(900)) {
      setProfitFeedback({
        ok: false,
        showShelf: true,
        msg: 'Hold on — watch the refurbished laptop leave the shelf! You no longer own that laptop. What did it originally cost the business ($600)? Subtract that cost from $900 and revise your profit.',
      });
      api.recordMistake({
        source: 'First Sale',
        topic: 'income_statement',
        patternTag: 'omitted_cogs_on_sale',
        title: 'Confused Revenue ($900) with Profit ($300)',
        originalFacts: 'Sold a laptop for $900 that originally cost $600 from Inventory.',
        userAnswer: '$900 profit',
        correctTreatment: '$900 revenue − $600 COGS = $300 profit.',
      }).catch(() => {});
    } else {
      setProfitFeedback({
        ok: false,
        showShelf: true,
        msg: 'Profit = Sale Price ($900) minus the cost of the laptop leaving inventory ($600). Try again!',
      });
    }
  };

  const checkJanCash = () => {
    const c = parseDollarInput(cashInput);
    if (c === 0) {
      setCashFeedback({
        ok: true,
        showTerms: false,
        msg: 'Exactly right — $0 cash collected in January! Because the customer owes $900 until February, accounting gives that $900 IOU a clear name: Accounts Receivable.',
      });
    } else if (c === dollars(900)) {
      setCashFeedback({
        ok: false,
        showTerms: true,
        msg: 'Check the payment terms again: “The customer will pay in February.” How much cash actually hit the bank account in January? Revise your answer below.',
      });
      api.recordMistake({
        source: 'First Sale',
        topic: 'foundations',
        patternTag: 'confused_credit_sale_with_cash',
        title: 'Assumed credit sale collected $900 cash immediately',
        originalFacts: 'Delivered $900 laptop on Jan 28; customer pays in February.',
        userAnswer: '$900 cash in January',
        correctTreatment: '$0 cash in January; $900 sits in Accounts Receivable until February.',
      }).catch(() => {});
    } else {
      setCashFeedback({
        ok: false,
        showTerms: true,
        msg: 'Payment terms say the customer pays in February — so January cash collected is $0.',
      });
    }
  };

  const checkFebruaryPrediction = () => {
    const r = parseDollarInput(febRevInput);
    const p = parseDollarInput(febProfitInput);
    const cfo = parseDollarInput(febCfoInput);
    const notes: string[] = [];
    let allGood = true;
    if (r === 0) notes.push('✓ February Revenue: $0 (already earned in January when delivered!)');
    else {
      allGood = false;
      notes.push('✗ February Revenue is $0 — revenue was already earned in January! Recording $900 again would double-count revenue.');
      api.recordMistake({
        source: 'First Sale (February)',
        topic: 'foundations',
        patternTag: 'double_counted_revenue_on_collection',
        title: 'Recorded new revenue when collecting February cash',
        originalFacts: 'Customer paid $900 in February for the laptop delivered in January.',
        userAnswer: `February Revenue = ${febRevInput}`,
        correctTreatment: 'February Revenue is $0; Debit Cash $900 / Credit Accounts Receivable $900.',
      }).catch(() => {});
    }
    if (p === 0) notes.push('✓ February Profit: $0');
    else {
      allGood = false;
      notes.push('✗ February Profit is $0 — collecting an existing receivable simply converts AR into Cash.');
    }
    if (cfo === dollars(900)) notes.push('✓ February Operating Cash Flow: +$900 (AR drops by $900 → +$900 cash inflow!)');
    else {
      allGood = false;
      notes.push('✗ February Operating Cash Flow is +$900 (the cash collected from the customer).');
    }
    setFebFeedback(notes);
    setFebChecked(true);
    api.recordAttempt({
      source: 'first_sale',
      topic: 'foundations',
      itemKey: 'first_sale_feb_prediction',
      scoreFraction: allGood ? 1 : 0.33,
      usedHint: false,
    }).catch(() => {});
  };

  const checkHalfUpfront = () => {
    const checks = [
      { label: 'Jan Revenue', got: parseDollarInput(halfJanRev), exp: dollars(900) },
      { label: 'Jan Profit', got: parseDollarInput(halfJanProfit), exp: dollars(300) },
      { label: 'Jan CFO', got: parseDollarInput(halfJanCfo), exp: dollars(450) },
      { label: 'Feb Profit', got: parseDollarInput(halfFebProfit), exp: 0 },
      { label: 'Feb CFO', got: parseDollarInput(halfFebCfo), exp: dollars(450) },
    ];
    let correct = 0;
    const msgs = checks.map((c) => {
      if (c.got === c.exp) {
        correct += 1;
        return `✓ ${c.label}: exact ($${c.exp / 100})`;
      }
      return `✗ ${c.label}: expected $${c.exp / 100}`;
    });
    const perfect = correct === checks.length;
    setHalfFeedback(msgs);
    setHalfChecked(true);
    setHalfPerfect(perfect);
    api
      .recordAttempt({
        source: 'first_sale',
        topic: 'foundations',
        itemKey: 'first_sale_half_upfront',
        scoreFraction: correct / checks.length,
        usedHint: false,
        unlockMilestone: perfect ? 'first_sale_complete' : undefined,
      })
      .then(() => {
        if (perfect) {
          api.saveCheckpoint('first_sale', { status: 'completed', data: { stage: 3 } }).catch(() => {});
          onMilestoneUnlocked();
        }
      })
      .catch(() => {});
  };

  return (
    <div className="stack-md" style={{ maxWidth: 1220, margin: '0 auto' }}>
      {/* Stage Bar */}
      <div className="panel-subtle stack-sm">
        <div className="row-between">
          <div>
            <span className="badge badge-gold">Northstar Refurb Co. · First Two-Month Sale</span>
            <h2 style={{ fontSize: 22, marginTop: 4 }}>
              {stage === 0 && 'Step 1 · Predict January Before Seeing Any Journal Entry'}
              {stage === 1 && 'Step 2 · January Across All Three Statements'}
              {stage === 2 && 'Step 3 · Advance to February (Customer Pays $900)'}
              {stage === 3 && 'Step 4 · Fresh Variation: Customer Pays Half ($450) on Delivery'}
            </h2>
          </div>
          <div className="row-wrap" style={{ gap: 6 }}>
            {['1. Jan Questions', '2. Jan Statements', '3. Feb Collection', '4. Half-Upfront'].map((lbl, i) => (
              <button
                key={lbl}
                type="button"
                className={`btn btn-sm ${stage === i ? 'btn-primary' : ''}`}
                onClick={() => setStage(i)}
                data-testid={`fs-stage-btn-${i}`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${((stage + 1) / 4) * 100}%` }} />
        </div>
      </div>

      {/* Opening Balances Strip — Visible Origin of Every Dollar */}
      <div className="panel-subtle row-between" data-testid="opening-balances-strip">
        <div style={{ fontSize: 13.5 }}>
          <strong>Jan 1 Opening Balances (Visible Origin of Every Dollar):</strong> Owner supplied{' '}
          <strong className="mono">$1,600</strong> of opening equity →{' '}
          <strong className="mono">$1,000</strong> Cash + <strong className="mono">$600</strong> Inventory (1 refurbished laptop).
        </div>
        <span className="badge badge-emerald mono">Assets $1,600 = Equity $1,600</span>
      </div>

      {/* STAGE 0: Three Sequential Questions Before Any Journal Entry */}
      {stage === 0 && (
        <div className="panel stack-lg">
          <div className="callout callout-gold stack-sm" style={{ fontSize: 15 }}>
            <strong>January 28 Event:</strong> Northstar Refurb Co. delivers the refurbished laptop
            (which cost <strong>$600</strong>) to a customer for <strong>$900</strong>.{' '}
            <strong>The customer will pay in February.</strong> Ignore taxes and other expenses.
          </div>

          {/* Q1: Revenue */}
          <div className="panel-subtle stack-sm">
            <strong>1. How much revenue did the business earn in January?</strong>
            <div className="row-wrap">
              <span className="mono">$</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="e.g. 900"
                value={revInput}
                onChange={(e) => setRevInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && checkJanRev()}
                style={{ width: 120 }}
                className="mono"
                data-testid="fs-q1-rev-input"
              />
              <button type="button" className="btn btn-primary btn-sm" onClick={checkJanRev} data-testid="fs-q1-submit">
                Check
              </button>
            </div>
            {revFeedback && (
              <div className={`callout ${revFeedback.ok ? 'callout-emerald' : 'callout-coral'}`} style={{ fontSize: 14 }}>
                {revFeedback.msg}
              </div>
            )}
          </div>

          {/* Q2: Profit (appears once Q1 answered) */}
          {janQIndex >= 1 && (
            <div className="panel-subtle stack-sm">
              <strong>2. How much profit did it earn on the sale?</strong>
              <div className="row-wrap">
                <span className="mono">$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 300"
                  value={profitInput}
                  onChange={(e) => setProfitInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && checkJanProfit()}
                  style={{ width: 120 }}
                  className="mono"
                  data-testid="fs-q2-profit-input"
                />
                <button type="button" className="btn btn-primary btn-sm" onClick={checkJanProfit} data-testid="fs-q2-submit">
                  Check
                </button>
              </div>
              {profitFeedback && (
                <div className={`callout ${profitFeedback.ok ? 'callout-emerald' : 'callout-coral'} stack-sm`} style={{ fontSize: 14 }} data-testid="fs-q2-feedback">
                  {profitFeedback.showShelf && (
                    <div className="row-wrap" style={{ color: 'var(--accent-gold)' }}>
                      <PackageCheck size={18} />
                      <strong>Shelf Visual: 1 Laptop (Cost: $600) → Left Inventory → Delivered to Customer</strong>
                    </div>
                  )}
                  <div>{profitFeedback.msg}</div>
                </div>
              )}
            </div>
          )}

          {/* Q3: Cash Collected (appears once Q2 answered) */}
          {janQIndex >= 2 && (
            <div className="panel-subtle stack-sm">
              <strong>3. How much cash did it collect in January?</strong>
              <div className="row-wrap">
                <span className="mono">$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 0"
                  value={cashInput}
                  onChange={(e) => setCashInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && checkJanCash()}
                  style={{ width: 120 }}
                  className="mono"
                  data-testid="fs-q3-cash-input"
                />
                <button type="button" className="btn btn-primary btn-sm" onClick={checkJanCash} data-testid="fs-q3-submit">
                  Check
                </button>
              </div>
              {cashFeedback && (
                <div className={`callout ${cashFeedback.ok ? 'callout-emerald' : 'callout-coral'} stack-sm`} style={{ fontSize: 14 }} data-testid="fs-q3-feedback">
                  {cashFeedback.showTerms && (
                    <div style={{ color: 'var(--accent-gold)', fontWeight: 600 }}>
                      Payment Terms Highlight: “The customer will pay in February.”
                    </div>
                  )}
                  <div>{cashFeedback.msg}</div>
                  {cashFeedback.ok && (
                    <div className="callout callout-blue" style={{ marginTop: 4 }}>
                      <strong>New Term — <Term word="accounts receivable">Accounts Receivable</Term>:</strong>{' '}
                      The $900 legal claim your business holds while waiting for the customer to pay in February. It sits under Current Assets right below Cash.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {cashFeedback?.ok && (
            <div className="row-between">
              <span style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                Now let’s see those exact numbers across all three financial statements side by side.
              </span>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setStage(1)}
                data-testid="fs-to-jan-statements"
              >
                See January’s 3 Statements <ArrowRight size={16} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* STAGE 1: January Three Statements Side-by-Side + Expandable CFO Reconciliation */}
      {stage === 1 && (
        <div className="panel stack-lg">
          <div className="callout callout-blue" style={{ fontSize: 14.5 }}>
            <strong>Notice the headline paradox:</strong> January earned <strong>$300 Net Income</strong>,
            yet <strong>Cash Flow from Operations is $0</strong>! Click <strong>Expand CFO</strong> (already
            open below) and click each adjustment row (`−$900` Accounts Receivable and `+$600` Inventory)
            to trace it straight back to the January 28 sale.
          </div>

          <ThreeStatementsBoard statements={fullCreditCase.january} expandCfoByDefault />

          <div className="row-between">
            <span style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
              Ready to advance one month to February when the customer pays?
            </span>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setStage(2)}
              data-testid="fs-advance-feb"
            >
              Advance to February (Customer Pays $900) <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* STAGE 2: February Collection Prediction + Side-by-Side Statements */}
      {stage === 2 && (
        <div className="panel stack-lg">
          <div className="callout callout-gold" style={{ fontSize: 15 }}>
            <strong>February 14 Event:</strong> The customer wires <strong>$900 cash</strong> to pay
            for the laptop delivered in January. Predict February’s numbers before revealing the
            statements:
          </div>

          <div className="grid-3">
            <label className="panel-subtle stack-sm">
              <strong>February Revenue ($)</strong>
              <input
                type="text"
                inputMode="decimal"
                value={febRevInput}
                onChange={(e) => setFebRevInput(e.target.value)}
                placeholder="0"
                className="mono"
                data-testid="fs-feb-rev"
              />
            </label>
            <label className="panel-subtle stack-sm">
              <strong>February Profit ($)</strong>
              <input
                type="text"
                inputMode="decimal"
                value={febProfitInput}
                onChange={(e) => setFebProfitInput(e.target.value)}
                placeholder="0"
                className="mono"
                data-testid="fs-feb-profit"
              />
            </label>
            <label className="panel-subtle stack-sm">
              <strong>February Operating Cash Flow ($)</strong>
              <input
                type="text"
                inputMode="decimal"
                value={febCfoInput}
                onChange={(e) => setFebCfoInput(e.target.value)}
                placeholder="900"
                className="mono"
                data-testid="fs-feb-cfo"
              />
            </label>
          </div>

          <div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={checkFebruaryPrediction}
              data-testid="fs-feb-submit"
            >
              Check & Reveal February Statements
            </button>
          </div>

          {febChecked && (
            <div className="stack-md">
              <div className="callout callout-emerald stack-sm" style={{ fontSize: 14 }}>
                {febFeedback.map((f, i) => (
                  <div key={i}>{f}</div>
                ))}
              </div>

              <ThreeStatementsBoard statements={fullCreditCase.february} expandCfoByDefault />

              <div className="row-between">
                <span style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  Now try a fresh variation where the customer pays HALF ($450) on delivery!
                </span>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setStage(3)}
                  data-testid="fs-to-half-upfront"
                >
                  Try Fresh Half-Upfront Variation <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* STAGE 3: Fresh Unassisted Variation — Customer Pays Half ($450) on Delivery & Half ($450) in Feb */}
      {stage === 3 && (
        <div className="panel stack-lg">
          <div className="callout callout-blue" style={{ fontSize: 15 }}>
            <strong>Fresh Variation (Work It Out Yourself):</strong> Same opening balances ($1,000
            Cash, $600 Laptop, $1,600 Equity) and same $900 sale on January 28 — EXCEPT now the
            customer pays <strong>$450 cash on delivery in January</strong> and the remaining{' '}
            <strong>$450 in February</strong>.
          </div>

          <div className="grid-2">
            <div className="panel-subtle stack-sm">
              <strong>January 2026 Predictions</strong>
              <div className="row-between">
                <span>Jan Revenue ($)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={halfJanRev}
                  onChange={(e) => setHalfJanRev(e.target.value)}
                  style={{ width: 110 }}
                  className="mono"
                  data-testid="half-jan-rev"
                />
              </div>
              <div className="row-between">
                <span>Jan Profit ($)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={halfJanProfit}
                  onChange={(e) => setHalfJanProfit(e.target.value)}
                  style={{ width: 110 }}
                  className="mono"
                  data-testid="half-jan-profit"
                />
              </div>
              <div className="row-between">
                <span>Jan Operating Cash Flow ($)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={halfJanCfo}
                  onChange={(e) => setHalfJanCfo(e.target.value)}
                  style={{ width: 110 }}
                  className="mono"
                  data-testid="half-jan-cfo"
                />
              </div>
            </div>

            <div className="panel-subtle stack-sm">
              <strong>February 2026 Predictions</strong>
              <div className="row-between">
                <span>Feb Profit ($)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={halfFebProfit}
                  onChange={(e) => setHalfFebProfit(e.target.value)}
                  style={{ width: 110 }}
                  className="mono"
                  data-testid="half-feb-profit"
                />
              </div>
              <div className="row-between">
                <span>Feb Operating Cash Flow ($)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={halfFebCfo}
                  onChange={(e) => setHalfFebCfo(e.target.value)}
                  style={{ width: 110 }}
                  className="mono"
                  data-testid="half-feb-cfo"
                />
              </div>
            </div>
          </div>

          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-primary"
              onClick={checkHalfUpfront}
              data-testid="half-submit-btn"
            >
              Verify Half-Upfront Solution
            </button>
            {halfChecked && !halfPerfect && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setHalfChecked(false)}
              >
                <RefreshCw size={14} /> Revise Numbers
              </button>
            )}
          </div>

          {halfChecked && (
            <div className="stack-md" data-testid="half-result-box">
              <div className={`callout ${halfPerfect ? 'callout-emerald' : 'callout-gold'} stack-sm`}>
                <div className="row-wrap">
                  {halfPerfect && <CheckCircle2 size={20} color="var(--accent-emerald)" />}
                  <strong>
                    {halfPerfect
                      ? 'Milestone Earned! January profit stayed $300 while CFO split $450 in January and $450 in February.'
                      : 'Check the exact figures below:'}
                  </strong>
                </div>
                {halfFeedback.map((m, i) => (
                  <div key={i} style={{ fontSize: 14 }}>{m}</div>
                ))}
              </div>

              <ThreeStatementsBoard statements={halfUpfrontCase.january} expandCfoByDefault />

              <div className="row-wrap" style={{ gap: 10 }}>
                <button type="button" className="btn btn-primary" onClick={onGoToGuided}>
                  Next: Guided Transactions & Paired Contrasts →
                </button>
                <button type="button" className="btn btn-emerald" onClick={onGoToCloseMonth1}>
                  Jump into Month 1 Close →
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
