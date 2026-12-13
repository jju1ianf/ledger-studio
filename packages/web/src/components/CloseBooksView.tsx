import React, { useEffect, useMemo, useState } from 'react';
import {
  AccountCode,
  CHART_OF_ACCOUNTS,
  CloseEvaluationReport,
  JournalEntry,
  JournalLine,
  MONTHLY_CLOSE_CHAPTERS,
  PeriodFinancialStatements,
  SourceDocument,
  StatementDiffItem,
  compareStatementVersions,
  dollars,
  formatMoney,
  getAccount,
  parseDollarInput,
  validateJournalEntry,
} from '@ledger-studio/accounting-engine';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  GitCompare,
  HelpCircle,
  Plus,
  Save,
  Send,
  Trash2,
  Wrench,
} from 'lucide-react';
import { api, CloseChapterResponse, CloseSubmissionClient } from '../api';
import { ThreeStatementsBoard } from './ThreeStatementsBoard';

interface CloseBooksViewProps {
  initialChapter?: number;
  onRefresh: () => void;
  onResumeSync: (chapterNumber: number) => void;
}

interface EditableLine {
  account: AccountCode;
  debitText: string;
  creditText: string;
}

type CashFlowTagOpt = '' | NonNullable<JournalEntry['cashFlowTag']>;

interface EditableEntry {
  id: string;
  description: string;
  cashFlowTag: CashFlowTagOpt;
  lines: EditableLine[];
}

function centsToInput(c: number): string {
  if (!c) return '';
  const d = c / 100;
  return Number.isInteger(d) ? String(d) : d.toFixed(2);
}

function journalToEditable(entry: JournalEntry): EditableEntry {
  return {
    id: entry.id,
    description: entry.description,
    cashFlowTag: entry.cashFlowTag ?? '',
    lines: entry.lines.map((l) => ({
      account: l.account,
      debitText: centsToInput(l.debit),
      creditText: centsToInput(l.credit),
    })),
  };
}

function makeBlankEditable(doc: SourceDocument, idx: number): EditableEntry {
  return {
    id: `${doc.id}-u-${idx}`,
    description: doc.title,
    cashFlowTag: '',
    lines: [
      { account: '1000', debitText: '', creditText: '' },
      { account: '4000', debitText: '', creditText: '' },
    ],
  };
}

function editableToJournal(
  ed: EditableEntry,
  doc: SourceDocument,
  periodId: string,
): JournalEntry | null {
  const lines: JournalLine[] = [];
  for (const l of ed.lines) {
    const dr = parseDollarInput(l.debitText) ?? 0;
    const cr = parseDollarInput(l.creditText) ?? 0;
    if (dr === 0 && cr === 0) continue;
    lines.push({ account: l.account, debit: Math.max(0, dr), credit: Math.max(0, cr) });
  }
  if (lines.length === 0) return null;
  return {
    id: ed.id,
    date: doc.date,
    periodId,
    sourceDocId: doc.id,
    description: ed.description.trim() || doc.title,
    isAdjustment: doc.isAdjustment,
    cashFlowTag: ed.cashFlowTag || undefined,
    lines,
  };
}

export const CloseBooksView: React.FC<CloseBooksViewProps> = ({
  initialChapter = 1,
  onRefresh,
  onResumeSync,
}) => {
  const [chapterNum, setChapterNum] = useState(initialChapter);
  const [data, setData] = useState<CloseChapterResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [entriesByDoc, setEntriesByDoc] = useState<Record<string, EditableEntry[]>>({});
  const [showHintByDoc, setShowHintByDoc] = useState<Record<string, boolean>>({});
  const [usedHint, setUsedHint] = useState(false);

  const [draftStatus, setDraftStatus] = useState<string | null>(null);
  const [previewStatements, setPreviewStatements] = useState<PeriodFinancialStatements | null>(null);
  const [latestReport, setLatestReport] = useState<CloseEvaluationReport | null>(null);
  const [submissions, setSubmissions] = useState<CloseSubmissionClient[]>([]);
  const [versionDiff, setVersionDiff] = useState<StatementDiffItem[] | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setChapterNum(initialChapter);
  }, [initialChapter]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setDraftStatus(null);
    setLatestReport(null);
    setVersionDiff(null);
    setShowHintByDoc({});
    setUsedHint(false);

    onResumeSync(chapterNum);

    api
      .getCloseChapter(chapterNum)
      .then((res) => {
        if (!active) return;
        setData(res);
        setPreviewStatements(res.previewStatements);
        setSubmissions(res.submissions);

        // Seed editable entries from saved draft (or latest submission if no draft; submissions are newest-first)
        const sourceList =
          res.draftEntries.length > 0
            ? res.draftEntries
            : res.submissions.length > 0
              ? res.submissions[0].entries
              : [];

        const grouped: Record<string, EditableEntry[]> = {};
        for (const doc of res.chapter.documents) {
          const matching = sourceList.filter((e) => e.sourceDocId === doc.id);
          grouped[doc.id] =
            matching.length > 0
              ? matching.map(journalToEditable)
              : [makeBlankEditable(doc, 1)];
        }
        setEntriesByDoc(grouped);
        setSelectedDocId(res.chapter.documents[0]?.id ?? '');

        if (res.submissions.length >= 2) {
          const prev = res.submissions[1];
          const curr = res.submissions[0];
          setVersionDiff(compareStatementVersions(prev.statements, curr.statements));
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [chapterNum]);

  const chapter = data?.chapter ?? null;
  const selectedDoc = useMemo(
    () => chapter?.documents.find((d) => d.id === selectedDocId) ?? chapter?.documents[0] ?? null,
    [chapter, selectedDocId],
  );

  function collectAllJournalEntries(): { entries: JournalEntry[]; errors: string[] } {
    if (!chapter) return { entries: [], errors: [] };
    const entries: JournalEntry[] = [];
    const errors: string[] = [];

    for (const doc of chapter.documents) {
      const eds = entriesByDoc[doc.id] ?? [];
      for (const ed of eds) {
        const je = editableToJournal(ed, doc, chapter.periodId);
        if (!je) continue;
        const check = validateJournalEntry(je);
        if (!check.valid) {
          errors.push(`${doc.title}: ${check.errors.join('; ')}`);
        } else {
          entries.push(je);
        }
      }
    }
    return { entries, errors };
  }

  function docStatus(doc: SourceDocument): 'empty' | 'balanced' | 'unbalanced' | 'flagged' {
    if (latestReport?.issues.some((i) => i.sourceDocId === doc.id)) return 'flagged';
    const eds = entriesByDoc[doc.id] ?? [];
    let anyPopulated = false;
    for (const ed of eds) {
      const je = editableToJournal(ed, doc, chapter?.periodId ?? '');
      if (!je) continue;
      anyPopulated = true;
      if (!validateJournalEntry(je).valid) return 'unbalanced';
    }
    return anyPopulated ? 'balanced' : 'empty';
  }

  function updateDocEntries(docId: string, updater: (prev: EditableEntry[]) => EditableEntry[]) {
    setEntriesByDoc((prev) => ({
      ...prev,
      [docId]: updater(prev[docId] ?? []),
    }));
  }

  async function handleSaveDraft() {
    if (!chapter) return;
    const { entries, errors } = collectAllJournalEntries();
    if (errors.length > 0) {
      setDraftStatus(`Cannot save unbalanced entry: ${errors[0]}`);
      return;
    }
    try {
      const res = await api.saveCloseDraft(chapter.chapterNumber, entries);
      setPreviewStatements(res.previewStatements);
      setDraftStatus(
        res.validationError
          ? `Draft saved (${entries.length} entries) — note: ${res.validationError}`
          : `Draft saved locally to SQLite (${entries.length} balanced entries). Safe to close & resume anytime!`,
      );
      onRefresh();
    } catch (err) {
      setDraftStatus(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleSubmitClose() {
    if (!chapter) return;
    const { entries, errors } = collectAllJournalEntries();
    if (errors.length > 0) {
      setDraftStatus(`Fix unbalanced journal entry before submitting: ${errors[0]}`);
      return;
    }
    if (entries.length === 0) {
      setDraftStatus('Enter at least one balanced journal entry before submitting the close.');
      return;
    }
    setSubmitting(true);
    setDraftStatus(null);
    try {
      const res = await api.submitClose(chapter.chapterNumber, entries, usedHint);
      setLatestReport(res.report);
      setSubmissions(res.submissions);
      setPreviewStatements(res.submission.statements);
      setVersionDiff(res.versionDiff);
      onRefresh();
    } catch (err) {
      setDraftStatus(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  function loadEntriesForDoc(doc: SourceDocument, sourceEntries: JournalEntry[], markHint: boolean) {
    if (markHint) setUsedHint(true);
    updateDocEntries(doc.id, () => sourceEntries.map(journalToEditable));
    setDraftStatus(null);
  }

  const openingRows = useMemo(() => {
    if (!data) return [];
    return Object.entries(data.openingBalances)
      .filter(([, bal]) => (bal ?? 0) !== 0)
      .map(([code, bal]) => ({
        code: code as AccountCode,
        name: getAccount(code as AccountCode).name,
        balance: bal ?? 0,
      }));
  }, [data]);

  const docEntries = selectedDoc ? entriesByDoc[selectedDoc.id] ?? [] : [];
  const latestSubmission = submissions.length > 0 ? submissions[0] : null;
  const activeStatements = previewStatements ?? latestSubmission?.statements ?? null;

  return (
    <div className="stack-lg">
      {/* Header & Chapter Tabs */}
      <div className="panel stack-md">
        <div className="row-between">
          <div>
            <span className="badge badge-gold">Close the Books · Northstar Refurb Co.</span>
            <h1 style={{ fontSize: 26, marginTop: 4 }}>Monthly Accounting Close</h1>
          </div>
          <div className="row-wrap">
            {MONTHLY_CLOSE_CHAPTERS.map((ch) => (
              <button
                key={ch.chapterNumber}
                type="button"
                className={`btn btn-sm ${chapterNum === ch.chapterNumber ? 'btn-primary' : ''}`}
                onClick={() => setChapterNum(ch.chapterNumber)}
                data-testid={`close-chapter-${ch.chapterNumber}`}
              >
                Month {ch.chapterNumber} ({ch.periodLabel.split(' ')[0]})
              </button>
            ))}
          </div>
        </div>

        {chapter && (
          <div className="grid-2">
            <div className="panel-subtle stack-sm">
              <strong style={{ fontSize: 15 }}>{chapter.title}</strong>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
                {chapter.complicationSummary}
              </p>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                <strong>Assumptions:</strong> {chapter.assumptions}
              </div>
            </div>

            <div className="panel-subtle stack-sm">
              <div className="row-between">
                <strong style={{ fontSize: 13.5 }}>Opening Balances ({chapter.periodLabel})</strong>
                <span className="badge badge-blue">
                  {chapter.chapterNumber > 1 ? 'Rolled from Prior Month' : 'Starting Equity'}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '4px 14px' }}>
                {openingRows.map((r) => (
                  <div key={r.code} className="row-between mono" style={{ fontSize: 12.5 }}>
                    <span style={{ color: 'var(--text-secondary)' }}>{r.name}</span>
                    <strong>{formatMoney(r.balance)}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {loading && <div className="panel">Loading monthly close inbox…</div>}
      {error && <div className="callout callout-coral">{error}</div>}

      {!loading && chapter && selectedDoc && (
        <>
          {/* Inbox + Journal Entry Workspace */}
          <div className="close-workspace-grid">
            {/* Source Document Inbox */}
            <div className="panel stack-sm">
              <div className="row-between">
                <h2 style={{ fontSize: 17 }}>Source Document Inbox ({chapter.documents.length})</h2>
                <span className="badge mono">{submissions.length} sub{submissions.length === 1 ? '' : 's'}</span>
              </div>

              {chapter.documents.map((doc) => {
                const st = docStatus(doc);
                const active = doc.id === selectedDoc.id;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setSelectedDocId(doc.id)}
                    data-testid={`close-doc-${doc.id}`}
                    style={{
                      textAlign: 'left',
                      background: active ? 'var(--accent-navy-tint)' : 'var(--bg-surface)',
                      border: `1px solid ${
                        st === 'flagged'
                          ? 'var(--accent-coral)'
                          : active
                            ? 'var(--accent-navy)'
                            : 'var(--border-subtle)'
                      }`,
                      borderLeft: active ? '3px solid var(--accent-navy)' : undefined,
                      borderRadius: 4,
                      padding: '10px 12px',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <div className="row-between" style={{ marginBottom: 4 }}>
                      <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {doc.date}
                      </span>
                      <span
                        className={`badge ${
                          st === 'flagged'
                            ? 'badge-coral'
                            : st === 'balanced'
                              ? 'badge-emerald'
                              : st === 'unbalanced'
                                ? 'badge-gold'
                                : ''
                        }`}
                      >
                        {st === 'flagged'
                          ? 'Needs Fix'
                          : st === 'balanced'
                            ? 'Entered'
                            : st === 'unbalanced'
                              ? 'Unbalanced'
                              : 'Pending'}
                      </span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>{doc.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {doc.counterparty} {doc.isAdjustment ? '· Period-End Adjustment' : ''}
                    </div>
                  </button>
                );
              })}

              <div className="row-wrap" style={{ marginTop: 8, paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleSaveDraft}
                  data-testid="close-save-draft-btn"
                >
                  <Save size={14} /> Save Draft Halfway
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleSubmitClose}
                  disabled={submitting}
                  data-testid="close-submit-btn"
                >
                  <Send size={14} /> {submitting ? 'Closing…' : 'Submit Close'}
                </button>
              </div>
              {draftStatus && (
                <div className="callout callout-blue" style={{ fontSize: 12.5 }} data-testid="close-draft-status">
                  {draftStatus}
                </div>
              )}
            </div>

            {/* Active Source Document + Journal Entry Builder */}
            <div className="panel stack-md">
              <div className="row-between">
                <div className="stack-sm" style={{ gap: 3 }}>
                  <div className="row-wrap">
                    <FileText size={16} color="var(--accent-gold)" />
                    <span className="badge badge-blue mono">{selectedDoc.date}</span>
                    {selectedDoc.isAdjustment && <span className="badge badge-gold">Month-End Adjustment</span>}
                  </div>
                  <h2 style={{ fontSize: 20 }}>{selectedDoc.title}</h2>
                </div>
                <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{selectedDoc.counterparty}</span>
              </div>

              <div className="callout callout-gold stack-sm">
                <div style={{ fontSize: 14.5 }}>{selectedDoc.summary}</div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--text-secondary)' }}>
                  {selectedDoc.facts.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </div>

              {/* Helper actions: Hint, Fill GAAP, Test Common Trap */}
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setUsedHint(true);
                    setShowHintByDoc((prev) => ({ ...prev, [selectedDoc.id]: !prev[selectedDoc.id] }));
                  }}
                >
                  <HelpCircle size={14} /> {showHintByDoc[selectedDoc.id] ? 'Hide Hint' : 'Show Hint'}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => loadEntriesForDoc(selectedDoc, selectedDoc.expectedEntries, true)}
                  data-testid={`close-fill-expected-${selectedDoc.id}`}
                >
                  Fill GAAP Entry (Hint)
                </button>
                {selectedDoc.commonTrapEntries && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => loadEntriesForDoc(selectedDoc, selectedDoc.commonTrapEntries!, false)}
                    data-testid={`close-load-trap-${selectedDoc.id}`}
                  >
                    <AlertTriangle size={14} /> {selectedDoc.commonTrapLabel ?? 'Test Common Mistake'}
                  </button>
                )}
              </div>

              {showHintByDoc[selectedDoc.id] && (
                <div className="callout callout-blue" style={{ fontSize: 13.5 }}>
                  <strong>Hint:</strong> {selectedDoc.hint}
                </div>
              )}

              {/* Journal Entries for Selected Document */}
              <div className="stack-md">
                {docEntries.map((ed, eIdx) => {
                  const totalDr = ed.lines.reduce((s, l) => s + (parseDollarInput(l.debitText) ?? 0), 0);
                  const totalCr = ed.lines.reduce((s, l) => s + (parseDollarInput(l.creditText) ?? 0), 0);
                  const balanced = totalDr > 0 && totalDr === totalCr;
                  return (
                    <div key={ed.id} className="panel-subtle stack-sm">
                      <div className="row-between">
                        <strong style={{ fontSize: 13.5 }}>Journal Entry #{eIdx + 1}</strong>
                        <div className="row-wrap" style={{ gap: 8 }}>
                          <span className={`badge mono ${balanced ? 'badge-emerald' : totalDr + totalCr > 0 ? 'badge-coral' : ''}`}>
                            Dr {formatMoney(totalDr)} · Cr {formatMoney(totalCr)}
                          </span>
                          {docEntries.length > 1 && (
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              onClick={() =>
                                updateDocEntries(selectedDoc.id, (prev) => prev.filter((_, i) => i !== eIdx))
                              }
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="row-wrap">
                        <input
                          type="text"
                          value={ed.description}
                          onChange={(e) =>
                            updateDocEntries(selectedDoc.id, (prev) =>
                              prev.map((item, i) => (i === eIdx ? { ...item, description: e.target.value } : item)),
                            )
                          }
                          placeholder="Entry memo"
                          style={{ flex: '1 1 240px', fontSize: 13 }}
                        />
                        <select
                          value={ed.cashFlowTag}
                          onChange={(e) =>
                            updateDocEntries(selectedDoc.id, (prev) =>
                              prev.map((item, i) =>
                                i === eIdx ? { ...item, cashFlowTag: e.target.value as CashFlowTagOpt } : item,
                              ),
                            )
                          }
                          style={{ fontSize: 12.5 }}
                          aria-label="Cash flow classification"
                        >
                          <option value="">CF Tag: Auto (Operating)</option>
                          <option value="operating">Operating</option>
                          <option value="investing">Investing (CapEx)</option>
                          <option value="financing">Financing (Debt/Equity)</option>
                          <option value="noncash">Non-Cash Disclosure</option>
                        </select>
                      </div>

                      <table className="stmt-table">
                        <thead>
                          <tr>
                            <th>Account</th>
                            <th className="num" style={{ width: 120 }}>Debit ($)</th>
                            <th className="num" style={{ width: 120 }}>Credit ($)</th>
                            <th style={{ width: 36 }} />
                          </tr>
                        </thead>
                        <tbody>
                          {ed.lines.map((line, lIdx) => (
                            <tr key={lIdx}>
                              <td>
                                <select
                                  value={line.account}
                                  onChange={(e) =>
                                    updateDocEntries(selectedDoc.id, (prev) =>
                                      prev.map((item, i) =>
                                        i === eIdx
                                          ? {
                                              ...item,
                                              lines: item.lines.map((ln, j) =>
                                                j === lIdx ? { ...ln, account: e.target.value as AccountCode } : ln,
                                              ),
                                            }
                                          : item,
                                      ),
                                    )
                                  }
                                  style={{ width: '100%', fontSize: 13 }}
                                >
                                  {CHART_OF_ACCOUNTS.map((acc) => (
                                    <option key={acc.code} value={acc.code}>
                                      {acc.code} · {acc.name} ({acc.category})
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="num">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={line.debitText}
                                  onChange={(e) =>
                                    updateDocEntries(selectedDoc.id, (prev) =>
                                      prev.map((item, i) =>
                                        i === eIdx
                                          ? {
                                              ...item,
                                              lines: item.lines.map((ln, j) =>
                                                j === lIdx ? { ...ln, debitText: e.target.value } : ln,
                                              ),
                                            }
                                          : item,
                                      ),
                                    )
                                  }
                                  placeholder="0"
                                  className="mono"
                                  style={{ width: '100%', textAlign: 'right', fontSize: 13 }}
                                />
                              </td>
                              <td className="num">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={line.creditText}
                                  onChange={(e) =>
                                    updateDocEntries(selectedDoc.id, (prev) =>
                                      prev.map((item, i) =>
                                        i === eIdx
                                          ? {
                                              ...item,
                                              lines: item.lines.map((ln, j) =>
                                                j === lIdx ? { ...ln, creditText: e.target.value } : ln,
                                              ),
                                            }
                                          : item,
                                      ),
                                    )
                                  }
                                  placeholder="0"
                                  className="mono"
                                  style={{ width: '100%', textAlign: 'right', fontSize: 13 }}
                                />
                              </td>
                              <td>
                                {ed.lines.length > 2 && (
                                  <button
                                    type="button"
                                    className="btn btn-sm"
                                    onClick={() =>
                                      updateDocEntries(selectedDoc.id, (prev) =>
                                        prev.map((item, i) =>
                                          i === eIdx
                                            ? { ...item, lines: item.lines.filter((_, j) => j !== lIdx) }
                                            : item,
                                        ),
                                      )
                                    }
                                  >
                                    ×
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>

                      <div className="row-wrap">
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() =>
                            updateDocEntries(selectedDoc.id, (prev) =>
                              prev.map((item, i) =>
                                i === eIdx
                                  ? {
                                      ...item,
                                      lines: [...item.lines, { account: '1000', debitText: '', creditText: '' }],
                                    }
                                  : item,
                              ),
                            )
                          }
                        >
                          <Plus size={13} /> Add Line
                        </button>
                      </div>
                    </div>
                  );
                })}

                <div className="row-between">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      updateDocEntries(selectedDoc.id, (prev) => [
                        ...prev,
                        makeBlankEditable(selectedDoc, prev.length + 1),
                      ])
                    }
                  >
                    <Plus size={14} /> Add Second Entry for This Document (e.g. COGS)
                  </button>

                  {/* Quick Next Document button */}
                  {(() => {
                    const idx = chapter.documents.findIndex((d) => d.id === selectedDoc.id);
                    const nextDoc = chapter.documents[idx + 1];
                    return nextDoc ? (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setSelectedDocId(nextDoc.id)}
                      >
                        Next Document <ArrowRight size={14} />
                      </button>
                    ) : null;
                  })()}
                </div>
              </div>
            </div>
          </div>

          {/* Close Evaluation Report (Including Balanced-But-Wrong Diagnosis!) */}
          {latestReport && (
            <div
              className={`panel stack-md ${latestReport.isPerfect ? 'callout-emerald' : 'callout-coral'}`}
              data-testid="close-report"
            >
              <div className="row-between">
                <div className="row-wrap">
                  {latestReport.isPerfect ? (
                    <CheckCircle2 size={22} color="var(--accent-emerald)" />
                  ) : (
                    <AlertTriangle size={22} color="var(--accent-coral)" />
                  )}
                  <h2 style={{ fontSize: 20 }}>
                    {latestReport.isPerfect
                      ? `${chapter.periodLabel} Closed Cleanly (v${latestSubmission?.version ?? 1})!`
                      : `Close Submission v${latestSubmission?.version ?? 1} Saved — ${latestReport.issues.length} Issue${latestReport.issues.length === 1 ? '' : 's'} Found`}
                  </h2>
                </div>
                <div className="row-wrap">
                  <span className={`badge ${latestReport.balanceSheetBalanced ? 'badge-emerald' : 'badge-coral'}`}>
                    Balance Sheet: {latestReport.balanceSheetBalanced ? 'Balanced' : 'Unbalanced'}
                  </span>
                  {latestReport.isPerfect && chapter.chapterNumber < MONTHLY_CLOSE_CHAPTERS.length && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => setChapterNum(chapter.chapterNumber + 1)}
                      data-testid="close-next-month-btn"
                    >
                      Roll Balances into Month {chapter.chapterNumber + 1} →
                    </button>
                  )}
                </div>
              </div>

              {!latestReport.isPerfect && (
                <div className="stack-sm">
                  <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
                    Your v{latestSubmission?.version ?? 1} submission is preserved in history (and logged in your Mistake
                    Notebook). Notice that books can still balance while misstating Gross Profit, Revenue, or Liabilities!
                    Inspect each flagged document below, repair it, and re-submit to compare versions side-by-side.
                  </p>
                  {latestReport.issues.map((issue) => (
                    <div key={`${issue.sourceDocId}-${issue.errorPatternTag}`} className="panel-subtle stack-sm">
                      <div className="row-between">
                        <strong style={{ color: 'var(--accent-coral)' }}>{issue.headline}</strong>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => setSelectedDocId(issue.sourceDocId)}
                          data-testid={`close-fix-doc-${issue.sourceDocId}`}
                        >
                          <Wrench size={13} /> Inspect & Fix {issue.documentTitle.split('·')[0]}
                        </button>
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--accent-gold)' }}>
                        <strong>Statement Symptom:</strong> {issue.statementSymptom}
                      </div>
                      <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>{issue.explanation}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Side-by-side Version Comparison (v1 vs v2) */}
          {versionDiff && submissions.length >= 2 && (
            <div className="panel stack-sm" data-testid="close-version-diff">
              <div className="row-between">
                <div className="row-wrap">
                  <GitCompare size={18} color="var(--accent-gold)" />
                  <h2 style={{ fontSize: 18 }}>
                    Version Comparison · v{submissions[1].version} vs. v{submissions[0].version}
                  </h2>
                </div>
                <span className="badge badge-emerald">Both Versions Preserved</span>
              </div>
              <table className="stmt-table">
                <thead>
                  <tr>
                    <th>Statement Line</th>
                    <th>Statement</th>
                    <th className="num">v{submissions[1].version}</th>
                    <th className="num">v{submissions[0].version}</th>
                    <th className="num">Correction Delta</th>
                  </tr>
                </thead>
                <tbody>
                  {versionDiff.map((row) => (
                    <tr key={row.label} className={row.delta !== 0 ? 'stmt-row-highlight' : ''}>
                      <td>{row.label}</td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>{row.statement}</td>
                      <td className="num">{formatMoney(row.before)}</td>
                      <td className="num">{formatMoney(row.after)}</td>
                      <td className={`num ${row.delta > 0 ? 'pos' : row.delta < 0 ? 'neg' : ''}`}>
                        {row.delta === 0 ? '—' : formatMoney(row.delta, { showPlus: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Live 3-Statement Preview */}
          {activeStatements && (
            <div className="stack-sm">
              <div className="row-between">
                <h2 style={{ fontSize: 19 }}>
                  {chapter.periodLabel} Financial Statements (Derived from Your Entries)
                </h2>
                <span className="badge badge-blue">Click any dollar figure to inspect supporting entries</span>
              </div>
              <ThreeStatementsBoard statements={activeStatements} expandCfoByDefault />
            </div>
          )}
        </>
      )}
    </div>
  );
};
