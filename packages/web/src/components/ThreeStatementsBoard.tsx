import React, { useState } from 'react';
import {
  CashFlowAdjustmentLine,
  PeriodFinancialStatements,
  StatementLineItem,
  formatMoney,
} from '@ledger-studio/accounting-engine';
import { CheckCircle2, ChevronDown, ChevronRight, Info, X } from 'lucide-react';

interface ThreeStatementsBoardProps {
  statements: PeriodFinancialStatements;
  expandCfoByDefault?: boolean;
  onTraceEntry?: (entryId: string, label: string) => void;
}

export const ThreeStatementsBoard: React.FC<ThreeStatementsBoardProps> = ({
  statements,
  expandCfoByDefault = false,
  onTraceEntry,
}) => {
  const [bsMode, setBsMode] = useState<'ending' | 'activity'>('ending');
  const [cfoExpanded, setCfoExpanded] = useState(expandCfoByDefault);
  const [inspectedLine, setInspectedLine] = useState<StatementLineItem | null>(null);
  const [tracedAdj, setTracedAdj] = useState<CashFlowAdjustmentLine | null>(null);

  const { incomeStatement: is, balanceSheet: bs, cashFlowStatement: cf } = statements;

  return (
    <div className="stack-md">
      <div className="row-between">
        <div className="row-wrap" style={{ gap: 8 }}>
          <strong style={{ fontSize: 15 }}>Three Financial Statements · {statements.periodLabel}</strong>
          <span className={`badge ${bs.isBalanced ? 'badge-emerald' : 'badge-coral'}`}>
            <CheckCircle2 size={12} /> {bs.isBalanced ? 'Assets = L + E' : 'Out of Balance!'}
          </span>
          <span className={`badge ${cf.reconcilesToBalanceSheet ? 'badge-emerald' : 'badge-coral'}`}>
            {cf.reconcilesToBalanceSheet ? 'Cash Reconciles ✓' : 'Cash Mismatch!'}
          </span>
        </div>

        <div className="row-wrap" style={{ gap: 6 }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Balance Sheet view:</span>
          <button
            type="button"
            className={`btn btn-sm ${bsMode === 'ending' ? 'btn-primary' : ''}`}
            onClick={() => setBsMode('ending')}
            data-testid="bs-mode-ending"
          >
            Ending Balances
          </button>
          <button
            type="button"
            className={`btn btn-sm ${bsMode === 'activity' ? 'btn-primary' : ''}`}
            onClick={() => setBsMode('activity')}
            data-testid="bs-mode-activity"
          >
            Period Activity
          </button>
        </div>
      </div>

      <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
        <Info size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
        Click any line item to see its definition, formula, cross-statement connections, and supporting transactions.
      </div>

      <div className="statements-grid-3">
        {/* 1. INCOME STATEMENT */}
        <div className="statement-card" data-testid="stmt-income">
          <div className="statement-header">
            <strong>Income Statement</strong>
            <span className="badge mono">{statements.periodLabel}</span>
          </div>
          <table className="stmt-table">
            <thead>
              <tr>
                <th>Line Item</th>
                <th className="num">Period</th>
              </tr>
            </thead>
            <tbody>
              {is.lines.map((line) => (
                <tr
                  key={line.key}
                  className={`stmt-row-clickable ${line.isTotal ? 'stmt-row-total' : line.isSubtotal ? 'stmt-row-subtotal' : ''}`}
                  onClick={() => setInspectedLine(line)}
                >
                  <td>{line.label}</td>
                  <td className={`num ${line.amount < 0 ? 'neg' : ''}`}>{formatMoney(line.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 2. BALANCE SHEET */}
        <div className="statement-card" data-testid="stmt-balance-sheet">
          <div className="statement-header">
            <strong>Balance Sheet</strong>
            <span className="badge mono">
              {bsMode === 'ending' ? bs.asOfLabel : 'Period Δ'}
            </span>
          </div>
          <table className="stmt-table">
            <thead>
              <tr>
                <th>Account</th>
                <th className="num">{bsMode === 'ending' ? 'Ending' : 'Change'}</th>
              </tr>
            </thead>
            <tbody>
              {bs.lines.map((line) => {
                const displayVal =
                  bsMode === 'activity' && line.periodChange !== undefined ? line.periodChange : line.amount;
                return (
                  <tr
                    key={line.key}
                    className={`stmt-row-clickable ${line.isTotal ? 'stmt-row-total' : line.isSubtotal ? 'stmt-row-subtotal' : ''}`}
                    onClick={() => setInspectedLine(line)}
                  >
                    <td>{line.label}</td>
                    <td className={`num ${displayVal < 0 ? 'neg' : ''}`}>
                      {bsMode === 'activity' && line.periodChange !== undefined
                        ? formatMoney(displayVal, { showPlus: true })
                        : formatMoney(displayVal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 3. STATEMENT OF CASH FLOWS (INDIRECT) */}
        <div className="statement-card" data-testid="stmt-cash-flow">
          <div className="statement-header">
            <strong>Cash Flow (Indirect)</strong>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setCfoExpanded((v) => !v)}
              data-testid="toggle-cfo-expand"
            >
              {cfoExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              {cfoExpanded ? 'Hide CFO bridge' : 'Expand CFO'}
            </button>
          </div>
          <table className="stmt-table">
            <thead>
              <tr>
                <th>Cash Flow Line</th>
                <th className="num">Amount</th>
              </tr>
            </thead>
            <tbody>
              {cfoExpanded && (
                <>
                  <tr
                    className="stmt-row-clickable"
                    onClick={() => setInspectedLine(statements.lineIndex['is_net_income'])}
                  >
                    <td>Net Income (starting line)</td>
                    <td className={`num ${cf.netIncome < 0 ? 'neg' : ''}`}>{formatMoney(cf.netIncome)}</td>
                  </tr>
                  {cf.operatingAdjustments.map((adj) => (
                    <tr
                      key={adj.key}
                      className={`stmt-row-clickable ${tracedAdj?.key === adj.key ? 'stmt-row-highlight' : ''}`}
                      onClick={() => {
                        setTracedAdj(adj);
                        if (onTraceEntry && adj.supportingEntries[0]) {
                          onTraceEntry(adj.supportingEntries[0].entryId, adj.label);
                        }
                      }}
                      data-testid={`cfo-adj-${adj.key}`}
                    >
                      <td style={{ paddingLeft: 20, fontSize: 12.5 }}>{adj.label}</td>
                      <td className={`num ${adj.amount < 0 ? 'neg' : 'pos'}`}>
                        {formatMoney(adj.amount, { showPlus: true })}
                      </td>
                    </tr>
                  ))}
                </>
              )}
              <tr
                className="stmt-row-clickable stmt-row-subtotal"
                onClick={() => {
                  setCfoExpanded(true);
                  setInspectedLine(statements.lineIndex['cf_cfo']);
                }}
                data-testid="cfo-total-row"
              >
                <td>Cash Flow from Operations (CFO)</td>
                <td className={`num ${cf.cfo < 0 ? 'neg' : ''}`}>{formatMoney(cf.cfo)}</td>
              </tr>

              {cf.investingLines.map((il) => (
                <tr key={il.key} className="stmt-row-clickable" onClick={() => setTracedAdj(il)}>
                  <td style={{ paddingLeft: 20, fontSize: 12.5 }}>{il.label}</td>
                  <td className={`num ${il.amount < 0 ? 'neg' : 'pos'}`}>{formatMoney(il.amount)}</td>
                </tr>
              ))}
              <tr
                className="stmt-row-clickable stmt-row-subtotal"
                onClick={() => setInspectedLine(statements.lineIndex['cf_cfi'])}
              >
                <td>Cash Flow from Investing (CFI)</td>
                <td className={`num ${cf.cfi < 0 ? 'neg' : ''}`}>{formatMoney(cf.cfi)}</td>
              </tr>

              {cf.financingLines.map((fl) => (
                <tr key={fl.key} className="stmt-row-clickable" onClick={() => setTracedAdj(fl)}>
                  <td style={{ paddingLeft: 20, fontSize: 12.5 }}>{fl.label}</td>
                  <td className={`num ${fl.amount < 0 ? 'neg' : 'pos'}`}>{formatMoney(fl.amount)}</td>
                </tr>
              ))}
              <tr
                className="stmt-row-clickable stmt-row-subtotal"
                onClick={() => setInspectedLine(statements.lineIndex['cf_cff'])}
              >
                <td>Cash Flow from Financing (CFF)</td>
                <td className={`num ${cf.cff < 0 ? 'neg' : ''}`}>{formatMoney(cf.cff)}</td>
              </tr>

              <tr>
                <td>Opening Cash</td>
                <td className="num">{formatMoney(cf.openingCash)}</td>
              </tr>
              <tr>
                <td>Net Change in Cash</td>
                <td className={`num ${cf.netChangeInCash < 0 ? 'neg' : 'pos'}`}>
                  {formatMoney(cf.netChangeInCash, { showPlus: true })}
                </td>
              </tr>
              <tr className="stmt-row-total">
                <td>Ending Cash</td>
                <td className="num">{formatMoney(cf.endingCash)}</td>
              </tr>
            </tbody>
          </table>
          {cf.nonCashDisclosures.length > 0 && (
            <div style={{ padding: '8px 12px', fontSize: 12, color: 'var(--text-secondary)', borderTop: '1px solid var(--border-subtle)' }}>
              <strong>Non-Cash Disclosure:</strong>{' '}
              {cf.nonCashDisclosures.map((n) => `${n.description} (${formatMoney(n.amount)})`).join('; ')}
            </div>
          )}
        </div>
      </div>

      {/* Inline CFO Adjustment Trace Box */}
      {tracedAdj && (
        <div className="callout callout-emerald stack-sm" data-testid="cfo-trace-box">
          <div className="row-between">
            <strong>
              Cash Flow Trace · {tracedAdj.label} · {formatMoney(tracedAdj.amount, { showPlus: true })}
            </strong>
            <button type="button" className="btn btn-sm" onClick={() => setTracedAdj(null)}>
              <X size={14} />
            </button>
          </div>
          <div style={{ fontSize: 14 }}>{tracedAdj.explanation}</div>
          {tracedAdj.supportingEntries.length > 0 && (
            <div className="stack-sm">
              {tracedAdj.supportingEntries.map((ref, idx) => (
                <div key={`${ref.entryId}-${idx}`} className="panel-subtle row-between" style={{ fontSize: 13 }}>
                  <span>
                    <span className="mono" style={{ color: 'var(--text-muted)', marginRight: 8 }}>{ref.date}</span>
                    {ref.description}
                  </span>
                  <strong className="mono">{formatMoney(ref.impact, { showPlus: true })}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Non-Destructive Line-Item Inspector Drawer */}
      {inspectedLine && (
        <div className="drawer-backdrop" onClick={() => setInspectedLine(null)} role="dialog" aria-modal="true">
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()} data-testid="line-inspector-drawer">
            <div className="row-between">
              <div>
                <span className="badge badge-gold">Line-Item Inspector</span>
                <h3 style={{ fontSize: 21, marginTop: 4 }}>{inspectedLine.label}</h3>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => setInspectedLine(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="callout callout-gold row-between">
              <span>Reported Amount</span>
              <strong className="mono" style={{ fontSize: 22 }}>{formatMoney(inspectedLine.amount)}</strong>
            </div>

            {inspectedLine.openingAmount !== undefined && (
              <div className="panel-subtle row-between" style={{ fontSize: 13.5 }}>
                <span>Opening: <strong className="mono">{formatMoney(inspectedLine.openingAmount)}</strong></span>
                <span>Period Δ: <strong className="mono">{formatMoney(inspectedLine.periodChange ?? 0, { showPlus: true })}</strong></span>
              </div>
            )}

            <div className="stack-sm">
              <strong style={{ fontSize: 13.5 }}>What it means</strong>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)' }}>{inspectedLine.definition}</p>
            </div>

            <div className="stack-sm">
              <strong style={{ fontSize: 13.5 }}>How it is calculated</strong>
              <div className="panel-subtle mono" style={{ fontSize: 13 }}>{inspectedLine.formula}</div>
            </div>

            <div className="stack-sm">
              <strong style={{ fontSize: 13.5 }}>Where it appears elsewhere</strong>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
                {inspectedLine.whereElseItAppears}
              </p>
            </div>

            <div className="stack-sm">
              <strong style={{ fontSize: 13.5 }}>Supporting Transactions ({inspectedLine.supportingEntries.length})</strong>
              {inspectedLine.supportingEntries.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Derived subtotal or unchanged opening balance.
                </div>
              ) : (
                inspectedLine.supportingEntries.map((ref, idx) => (
                  <div key={`${ref.entryId}-${idx}`} className="panel-subtle row-between" style={{ fontSize: 13 }}>
                    <div>
                      <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{ref.date}</div>
                      <div>{ref.description}</div>
                    </div>
                    <strong className="mono">{formatMoney(ref.impact, { showPlus: true })}</strong>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
