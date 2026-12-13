import React, { useMemo, useState } from 'react';
import {
  AccountCode,
  CHART_OF_ACCOUNTS,
  GUIDED_TRANSACTIONS,
  PAIRED_CONTRAST_EXERCISES,
  buildPeriodStatements,
  evaluatePairedContrast,
  formatMoney,
  getAccount,
  parseDollarInput,
} from '@ledger-studio/accounting-engine';
import { CheckCircle2, Layers, Scale } from 'lucide-react';
import { api } from '../api';
import { Term } from './GlossaryTerm';
import { ThreeStatementsBoard } from './ThreeStatementsBoard';

export const GuidedPracticeView: React.FC<{ onRecorded: () => void }> = ({ onRecorded }) => {
  const [mode, setMode] = useState<'single' | 'paired'>('single');
  const [singleIdx, setSingleIdx] = useState(0);
  const [pairIdx, setPairIdx] = useState(0);

  return (
    <div className="stack-md" style={{ maxWidth: 1240, margin: '0 auto' }}>
      <div className="panel-subtle row-between">
        <div>
          <h2 style={{ fontSize: 22 }}>Guided Transactions & Paired Contrasts</h2>
          <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
            Understand the economic event first, introduce debits & credits second, and compare paired events where one fact changes.
          </div>
        </div>
        <div className="row-wrap" style={{ gap: 8 }}>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'single' ? 'btn-primary' : ''}`}
            onClick={() => setMode('single')}
            data-testid="guided-mode-single"
          >
            <Layers size={15} /> Step-by-Step Events ({GUIDED_TRANSACTIONS.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'paired' ? 'btn-primary' : ''}`}
            onClick={() => setMode('paired')}
            data-testid="guided-mode-paired"
          >
            <Scale size={15} /> Paired Contrasts ({PAIRED_CONTRAST_EXERCISES.length})
          </button>
        </div>
      </div>

      {mode === 'single' ? (
        <div className="stack-md">
          <div className="row-wrap" style={{ gap: 6 }}>
            {GUIDED_TRANSACTIONS.map((g, i) => (
              <button
                key={g.id}
                type="button"
                className={`btn btn-sm ${singleIdx === i ? 'btn-primary' : ''}`}
                onClick={() => setSingleIdx(i)}
              >
                {i + 1}. {g.title}
              </button>
            ))}
          </div>
          <SingleGuidedRunner
            key={GUIDED_TRANSACTIONS[singleIdx].id}
            exercise={GUIDED_TRANSACTIONS[singleIdx]}
            onRecorded={onRecorded}
          />
        </div>
      ) : (
        <div className="stack-md">
          <div className="row-wrap" style={{ gap: 6 }}>
            {PAIRED_CONTRAST_EXERCISES.map((p, i) => (
              <button
                key={p.id}
                type="button"
                className={`btn btn-sm ${pairIdx === i ? 'btn-primary' : ''}`}
                onClick={() => setPairIdx(i)}
              >
                {p.title}
              </button>
            ))}
          </div>
          <PairedContrastRunner
            key={PAIRED_CONTRAST_EXERCISES[pairIdx].id}
            pair={PAIRED_CONTRAST_EXERCISES[pairIdx]}
            onRecorded={onRecorded}
          />
        </div>
      )}
    </div>
  );
};

const SingleGuidedRunner: React.FC<{
  exercise: (typeof GUIDED_TRANSACTIONS)[number];
  onRecorded: () => void;
}> = ({ exercise, onRecorded }) => {
  const [econPick, setEconPick] = useState<string | null>(null);
  const [selectedAccounts, setSelectedAccounts] = useState<AccountCode[]>([]);
  const [accountsChecked, setAccountsChecked] = useState(false);
  const [predNi, setPredNi] = useState('');
  const [predCfo, setPredCfo] = useState('');
  const [predChecked, setPredChecked] = useState(false);

  const canonicalStatements = useMemo(
    () =>
      buildPeriodStatements({
        periodId: '2026-02',
        periodLabel: exercise.title,
        openingBalances: exercise.openingBalances,
        entries: exercise.canonicalEntries,
      }),
    [exercise],
  );

  const econChosen = exercise.economicOptions.find((o) => o.id === econPick);
  const candidateAccounts: AccountCode[] = ['1000', '1100', '1200', '1500', '2000', '2100', '2200', '2500', '4000', '4100', '5000', '6000', '6100'];

  const toggleAcct = (code: AccountCode) => {
    setAccountsChecked(false);
    setSelectedAccounts((prev) =>
      prev.includes(code) ? prev.filter((x) => x !== code) : [...prev, code],
    );
  };

  const accountsMatch =
    selectedAccounts.length === exercise.expectedAccounts.length &&
    exercise.expectedAccounts.every((c) => selectedAccounts.includes(c));

  const handlePredictSubmit = () => {
    setPredChecked(true);
    const niOk = parseDollarInput(predNi) === exercise.expectedNetIncomeDelta;
    const cfoOk = parseDollarInput(predCfo) === exercise.expectedCfoDelta;
    api
      .recordAttempt({
        source: 'guided',
        topic: exercise.topic,
        itemKey: exercise.id,
        scoreFraction: niOk && cfoOk ? 1 : niOk || cfoOk ? 0.5 : 0,
        usedHint: false,
      })
      .then(onRecorded)
      .catch(() => {});
  };

  return (
    <div className="panel stack-lg">
      <div className="callout callout-gold stack-sm">
        <div className="row-between">
          <strong>{exercise.title}</strong>
          <span className="badge mono">{exercise.eventDate}</span>
        </div>
        <p style={{ margin: 0, fontSize: 15 }}>{exercise.story}</p>
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Assumptions: {exercise.assumptions}</div>
      </div>

      {/* Step 1: Economic Reality First */}
      <div className="panel-subtle stack-sm">
        <strong>Step 1 · {exercise.economicQuestion}</strong>
        <div className="stack-sm">
          {exercise.economicOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`btn ${econPick === opt.id ? (opt.isCorrect ? 'btn-emerald' : 'btn-danger') : ''}`}
              style={{ justifyContent: 'flex-start', textAlign: 'left' }}
              onClick={() => setEconPick(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {econChosen && (
          <div className={`callout ${econChosen.isCorrect ? 'callout-emerald' : 'callout-coral'}`} style={{ fontSize: 14 }}>
            {econChosen.feedback}
          </div>
        )}
      </div>

      {/* Step 2: Select Affected Accounts (or confirm No Entry Today!) */}
      {econChosen?.isCorrect && (
        <div className="panel-subtle stack-sm">
          {exercise.isNoEntry ? (
            <div className="callout callout-emerald stack-sm">
              <div className="row-wrap">
                <CheckCircle2 size={18} color="var(--accent-emerald)" />
                <strong>Legitimate “No Entry Today” Case</strong>
              </div>
              <p style={{ margin: 0, fontSize: 14 }}>{exercise.noEntryExplanation}</p>
            </div>
          ) : (
            <>
              <strong>
                Step 2 · Which accounts are affected? (Click the {exercise.expectedAccounts.length} accounts)
              </strong>
              <div className="row-wrap" style={{ gap: 6 }}>
                {candidateAccounts.map((code) => {
                  const acc = getAccount(code);
                  const active = selectedAccounts.includes(code);
                  return (
                    <button
                      key={code}
                      type="button"
                      className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
                      onClick={() => toggleAcct(code)}
                    >
                      {acc.name}
                    </button>
                  );
                })}
              </div>
              <div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setAccountsChecked(true)}
                >
                  Check Selected Accounts
                </button>
              </div>
              {accountsChecked && (
                <div className={`callout ${accountsMatch ? 'callout-emerald' : 'callout-coral'}`} style={{ fontSize: 14 }}>
                  {accountsMatch
                    ? `Exact accounts! Now see the double-entry journal format: ${exercise.plainSummary}`
                    : `Expected accounts: ${exercise.expectedAccounts.map((c) => getAccount(c).name).join(' & ')}.`}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Step 3 & 4: Journal Entry (<Term>Debit</Term> / <Term>Credit</Term>) + Predict 3-Statement Effects */}
      {econChosen?.isCorrect && (exercise.isNoEntry || (accountsChecked && accountsMatch)) && (
        <div className="panel-subtle stack-md">
          {!exercise.isNoEntry && (
            <div className="callout callout-blue stack-sm">
              <strong>
                Step 3 · Journal Entry (<Term word="debit">Debits</Term> = <Term word="credit">Credits</Term>)
              </strong>
              <table className="stmt-table">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th className="num">Debit</th>
                    <th className="num">Credit</th>
                  </tr>
                </thead>
                <tbody>
                  {exercise.canonicalEntries.flatMap((e) =>
                    e.lines.map((l, idx) => (
                      <tr key={`${e.id}-${idx}`}>
                        <td>{getAccount(l.account).name}</td>
                        <td className="num">{l.debit > 0 ? formatMoney(l.debit) : ''}</td>
                        <td className="num">{l.credit > 0 ? formatMoney(l.credit) : ''}</td>
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            </div>
          )}

          <div className="stack-sm">
            <strong>Step 4 · Predict the 3-Statement Impact (enter signed dollar change, e.g. 0, -800, 1200)</strong>
            <div className="row-wrap">
              <label className="row-wrap" style={{ fontSize: 14 }}>
                Net Income Δ ($):
                <input
                  type="text"
                  inputMode="decimal"
                  value={predNi}
                  onChange={(e) => setPredNi(e.target.value)}
                  style={{ width: 100 }}
                  className="mono"
                />
              </label>
              <label className="row-wrap" style={{ fontSize: 14 }}>
                CFO Δ ($):
                <input
                  type="text"
                  inputMode="decimal"
                  value={predCfo}
                  onChange={(e) => setPredCfo(e.target.value)}
                  style={{ width: 100 }}
                  className="mono"
                />
              </label>
              <button type="button" className="btn btn-primary btn-sm" onClick={handlePredictSubmit}>
                Reveal 3 Statements
              </button>
            </div>
          </div>

          {predChecked && (
            <div className="stack-md">
              <div className="callout callout-emerald" style={{ fontSize: 14 }}>
                Expected Net Income Δ: <strong>{formatMoney(exercise.expectedNetIncomeDelta, { showPlus: true })}</strong>{' '}
                · Expected CFO Δ: <strong>{formatMoney(exercise.expectedCfoDelta, { showPlus: true })}</strong>.{' '}
                {exercise.plainSummary}
              </div>
              <ThreeStatementsBoard statements={canonicalStatements} expandCfoByDefault />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const PairedContrastRunner: React.FC<{
  pair: (typeof PAIRED_CONTRAST_EXERCISES)[number];
  onRecorded: () => void;
}> = ({ pair, onRecorded }) => {
  const { statementsA, statementsB } = useMemo(() => evaluatePairedContrast(pair), [pair]);
  const [pick, setPick] = useState<string | null>(null);
  const chosen = pair.options.find((o) => o.id === pick);

  const handlePick = (id: string) => {
    setPick(id);
    const opt = pair.options.find((o) => o.id === id);
    api
      .recordAttempt({
        source: 'guided',
        topic: pair.topic,
        itemKey: pair.id,
        scoreFraction: opt?.isCorrect ? 1 : 0,
        usedHint: false,
      })
      .then(onRecorded)
      .catch(() => {});
  };

  return (
    <div className="panel stack-lg">
      <div className="callout callout-gold">
        <strong>{pair.title}</strong>
        <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 4 }}>{pair.whatChanged}</div>
      </div>

      <div className="grid-2">
        {[
          { sc: pair.scenarioA, st: statementsA },
          { sc: pair.scenarioB, st: statementsB },
        ].map(({ sc, st }) => (
          <div key={sc.label} className="panel-subtle stack-sm">
            <strong style={{ color: 'var(--accent-gold)' }}>{sc.label}</strong>
            <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>{sc.story}</div>
            <table className="stmt-table">
              <tbody>
                <tr>
                  <td>Revenue</td>
                  <td className="num">{formatMoney(st.incomeStatement.revenue)}</td>
                </tr>
                <tr>
                  <td>Net Income</td>
                  <td className="num">{formatMoney(st.incomeStatement.netIncome)}</td>
                </tr>
                <tr>
                  <td>Ending Cash (Δ)</td>
                  <td className="num">
                    {formatMoney(st.cashFlowStatement.netChangeInCash, { showPlus: true })}
                  </td>
                </tr>
                <tr>
                  <td>Cash Flow from Operations (CFO)</td>
                  <td className="num">{formatMoney(st.cashFlowStatement.cfo, { showPlus: true })}</td>
                </tr>
                <tr>
                  <td>Cash Flow from Investing (CFI)</td>
                  <td className="num">{formatMoney(st.cashFlowStatement.cfi, { showPlus: true })}</td>
                </tr>
                <tr>
                  <td>Cash Flow from Financing (CFF)</td>
                  <td className="num">{formatMoney(st.cashFlowStatement.cff, { showPlus: true })}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ))}
      </div>

      <div className="panel-subtle stack-sm">
        <strong>{pair.question}</strong>
        {pair.options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={`btn ${pick === opt.id ? (opt.isCorrect ? 'btn-emerald' : 'btn-danger') : ''}`}
            style={{ justifyContent: 'flex-start', textAlign: 'left' }}
            onClick={() => handlePick(opt.id)}
          >
            {opt.label}
          </button>
        ))}
        {chosen && (
          <div className={`callout ${chosen.isCorrect ? 'callout-emerald' : 'callout-coral'} stack-sm`} style={{ fontSize: 14 }}>
            <div>{chosen.feedback}</div>
            <div style={{ color: 'var(--accent-gold)', fontWeight: 600 }}>Key Takeaway: {pair.keyTakeaway}</div>
          </div>
        )}
      </div>
    </div>
  );
};
