import React, { useEffect, useState } from 'react';
import { ANALYST_CASES, AnalystCase } from '@ledger-studio/accounting-engine';
import {
  CheckCircle2,
  FileSearch,
  Layers,
  Sparkles,
} from 'lucide-react';
import { api } from '../api';

interface AnalystCasesViewProps {
  initialCaseId?: string;
  onRefresh: () => void;
}

export const AnalystCasesView: React.FC<AnalystCasesViewProps> = ({
  initialCaseId,
  onRefresh,
}) => {
  const [activeId, setActiveId] = useState<string>(initialCaseId || ANALYST_CASES[0].id);
  const current: AnalystCase = ANALYST_CASES.find((c) => c.id === activeId) ?? ANALYST_CASES[0];

  const [calcInput, setCalcInput] = useState('');
  const [calcChecked, setCalcChecked] = useState<null | { ok: boolean; msg: string }>(null);

  const [selectedHyps, setSelectedHyps] = useState<string[]>([]);
  const [hypChecked, setHypChecked] = useState(false);

  const [selectedDisc, setSelectedDisc] = useState('');
  const [discChecked, setDiscChecked] = useState(false);

  const [selectedUpdate, setSelectedUpdate] = useState('');
  const [updateChecked, setUpdateChecked] = useState(false);

  useEffect(() => {
    if (initialCaseId) setActiveId(initialCaseId);
  }, [initialCaseId]);

  useEffect(() => {
    setCalcInput('');
    setCalcChecked(null);
    setSelectedHyps([]);
    setHypChecked(false);
    setSelectedDisc('');
    setDiscChecked(false);
    setSelectedUpdate('');
    setUpdateChecked(false);
  }, [activeId]);

  function handleCheckCalc() {
    const parsed = Number(calcInput.replace(/[$,%\s]/g, ''));
    if (!Number.isFinite(parsed)) {
      setCalcChecked({ ok: false, msg: 'Enter a numeric value.' });
      return;
    }
    const ok = Math.abs(parsed - current.expectedCalcNumber) <= current.calcTolerance;
    setCalcChecked({
      ok,
      msg: ok
        ? `Exact (${current.expectedCalcNumber} ${current.calcUnit})! ${current.calcFormulaExplanation}`
        : `You entered ${parsed} ${current.calcUnit}; exact calculation is ${current.expectedCalcNumber} ${current.calcUnit}. ${current.calcFormulaExplanation}`,
    });
  }

  function toggleHyp(id: string) {
    setSelectedHyps((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleFinishUpdate() {
    if (!selectedUpdate) return;
    setUpdateChecked(true);
    const chosen = current.updateOptions.find((o) => o.id === selectedUpdate);
    const calcOk = calcChecked?.ok ?? false;
    const discOk = current.disclosureOptions.find((d) => d.id === selectedDisc)?.isBest ?? false;
    const updOk = chosen?.isBest ?? false;

    const score = ((calcOk ? 1 : 0) + (discOk ? 1 : 0) + (updOk ? 1 : 0)) / 3;
    const unlockMilestone =
      current.id === 'case_profit_up_cash_down' && calcOk && updOk
        ? 'case_profit_up_cash_down'
        : undefined;

    await api.recordAttempt({
      source: 'case',
      topic: current.topic,
      itemKey: current.id,
      scoreFraction: Math.round(score * 100) / 100,
      usedHint: false,
      unlockMilestone,
    });
    onRefresh();
  }

  return (
    <div className="stack-lg" style={{ maxWidth: 1120, margin: '0 auto' }}>
      {/* Case Selector */}
      <div className="panel stack-md">
        <div className="row-between">
          <div>
            <span className="badge badge-gold">Analyst Cases · Reverse-Engineer the Statements</span>
            <h1 style={{ fontSize: 26, marginTop: 4 }}>Read Financials Like an Investment Analyst</h1>
          </div>
          <span className="badge badge-blue">4 Multi-Period Cases</span>
        </div>

        <div className="row-wrap">
          {ANALYST_CASES.map((c, idx) => (
            <button
              key={c.id}
              type="button"
              className={`btn btn-sm ${activeId === c.id ? 'btn-primary' : ''}`}
              onClick={() => setActiveId(c.id)}
              data-testid={`case-tab-${c.id}`}
            >
              Case {idx + 1}: {c.title.split('·')[1]?.trim() ?? c.title}
            </button>
          ))}
        </div>
      </div>

      {/* Statements Display */}
      <div className="panel stack-md">
        <div className="row-between">
          <div>
            <span className="badge badge-blue">{current.companyName}</span>
            <h2 style={{ fontSize: 22, marginTop: 4 }}>{current.title}</h2>
            <p style={{ margin: '4px 0 0', fontSize: 14.5, color: 'var(--text-secondary)' }}>
              {current.subtitle}
            </p>
          </div>
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
          <strong>Assumptions:</strong> {current.assumptions}
        </div>

        <div className="statement-card">
          <table className="stmt-table">
            <thead>
              <tr>
                <th>Financial Statement Line</th>
                <th>Statement</th>
                {current.periodHeaders.map((h) => (
                  <th key={h} className="num">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {current.tableRows.map((row) => (
                <tr key={row.label} className={row.highlightKey ? 'stmt-row-highlight' : ''}>
                  <td style={{ fontWeight: row.highlightKey ? 600 : 400 }}>{row.label}</td>
                  <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{row.section}</td>
                  <td className="num">{row.p1}</td>
                  <td className="num">{row.p2}</td>
                  {row.p3 && <td className="num">{row.p3}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Step 1: Quantify the Change */}
      <div className="panel stack-sm">
        <div className="row-wrap">
          <span className="badge badge-gold">Step 1 · Quantify the Change</span>
        </div>
        <p style={{ margin: 0, fontSize: 15 }}>{current.calcPrompt}</p>
        <div className="row-wrap">
          <input
            type="text"
            inputMode="decimal"
            className="mono"
            placeholder={`Number (${current.calcUnit})`}
            value={calcInput}
            onChange={(e) => setCalcInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCheckCalc()}
            data-testid="case-calc-input"
            style={{ width: 190 }}
          />
          <span className="mono" style={{ color: 'var(--text-muted)' }}>
            {current.calcUnit}
          </span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleCheckCalc}
            data-testid="case-calc-btn"
          >
            Check Calculation
          </button>
        </div>
        {calcChecked && (
          <div
            className={`callout ${calcChecked.ok ? 'callout-emerald' : 'callout-coral'}`}
            style={{ fontSize: 13.5 }}
            data-testid="case-calc-feedback"
          >
            {calcChecked.msg}
          </div>
        )}
      </div>

      {/* Step 2: Multiple Plausible Explanations */}
      <div className="panel stack-sm">
        <div className="row-wrap">
          <span className="badge badge-blue">Step 2 · What Can the Statements Alone Establish?</span>
        </div>
        <p style={{ margin: 0, fontSize: 15 }}>{current.hypothesisPrompt}</p>
        <div className="stack-sm">
          {current.hypotheses.map((h) => {
            const checked = selectedHyps.includes(h.id);
            return (
              <label
                key={h.id}
                className={`panel-subtle ${
                  hypChecked ? (h.isSupportedByStatements ? 'callout-emerald' : checked ? 'callout-coral' : '') : ''
                }`}
                style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleHyp(h.id)}
                  data-testid={`case-hyp-${h.id}`}
                  style={{ marginTop: 4 }}
                />
                <div className="stack-sm" style={{ gap: 3 }}>
                  <span style={{ fontSize: 14 }}>{h.label}</span>
                  {hypChecked && (
                    <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      <strong>{h.isSupportedByStatements ? 'Supported by statements:' : 'Not supported:'}</strong>{' '}
                      {h.feedback}
                    </span>
                  )}
                </div>
              </label>
            );
          })}
        </div>
        <div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setHypChecked(true)}
            disabled={selectedHyps.length === 0}
            data-testid="case-hyp-check-btn"
          >
            <Layers size={14} /> Check Supported Explanations
          </button>
        </div>
      </div>

      {/* Step 3: Select Additional Disclosure */}
      <div className="panel stack-sm">
        <div className="row-wrap">
          <span className="badge badge-gold">Step 3 · Choose the Best Disclosure to Test Your View</span>
        </div>
        <p style={{ margin: 0, fontSize: 15 }}>{current.disclosurePrompt}</p>
        <div className="stack-sm">
          {current.disclosureOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`btn ${selectedDisc === opt.id ? 'btn-primary' : ''}`}
              style={{ justifyContent: 'flex-start', textAlign: 'left', padding: '10px 14px' }}
              onClick={() => {
                setSelectedDisc(opt.id);
                setDiscChecked(true);
              }}
              data-testid={`case-disc-${opt.id}`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {discChecked && selectedDisc && (
          <div
            className={`callout ${
              current.disclosureOptions.find((o) => o.id === selectedDisc)?.isBest
                ? 'callout-emerald'
                : 'callout-coral'
            }`}
            style={{ fontSize: 13.5 }}
          >
            {current.disclosureOptions.find((o) => o.id === selectedDisc)?.feedback}
          </div>
        )}
      </div>

      {/* Step 4: Reveal Footnote / Aging Schedule & Update View */}
      {discChecked && (
        <div className="panel stack-md" data-testid="case-footnote-reveal">
          <div className="row-wrap">
            <FileSearch size={19} color="var(--accent-gold)" />
            <h3 style={{ fontSize: 19 }}>{current.revealedFootnoteTitle}</h3>
          </div>

          <div className="callout callout-blue stack-sm">
            {current.revealedFootnoteBody.map((p, i) => (
              <p key={i} style={{ margin: 0, fontSize: 14.5 }}>
                {p}
              </p>
            ))}

            {current.revealedFootnoteTable && (
              <div className="statement-card" style={{ marginTop: 6 }}>
                <table className="stmt-table">
                  <tbody>
                    {current.revealedFootnoteTable.map((row) => (
                      <tr key={row.col1}>
                        <td>{row.col1}</td>
                        <td className="num">{row.col2}</td>
                        <td className="num">{row.col3}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="stack-sm">
            <strong style={{ fontSize: 15 }}>{current.updateQuestion}</strong>
            {current.updateOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`btn ${selectedUpdate === opt.id ? 'btn-primary' : ''}`}
                style={{ justifyContent: 'flex-start', textAlign: 'left', padding: '10px 14px' }}
                onClick={() => setSelectedUpdate(opt.id)}
                data-testid={`case-update-${opt.id}`}
              >
                {opt.label}
              </button>
            ))}
            <div>
              <button
                type="button"
                className="btn btn-emerald"
                disabled={!selectedUpdate}
                onClick={handleFinishUpdate}
                data-testid="case-update-submit-btn"
              >
                <Sparkles size={15} /> Submit Updated Analyst View
              </button>
            </div>
          </div>

          {updateChecked && selectedUpdate && (
            <div
              className={`callout stack-sm ${
                current.updateOptions.find((o) => o.id === selectedUpdate)?.isBest
                  ? 'callout-emerald'
                  : 'callout-coral'
              }`}
              data-testid="case-final-feedback"
            >
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <CheckCircle2 size={17} />
                {current.updateOptions.find((o) => o.id === selectedUpdate)?.feedback}
              </strong>
              <div style={{ fontSize: 13.5, color: 'var(--text-primary)' }}>
                <strong>Worked Interpretation:</strong> {current.workedInterpretation}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
