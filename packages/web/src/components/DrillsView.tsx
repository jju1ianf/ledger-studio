import React, { useEffect, useMemo, useState } from 'react';
import {
  ACCOUNTING_DRILL_TYPES,
  AccountingDrillType,
  COURSE_TOPICS,
  CourseTopicId,
  DrillGradeResult,
  dollars,
  generateAccountingDrill,
  gradeAccountingDrill,
  parseDollarInput,
} from '@ledger-studio/accounting-engine';
import {
  CheckCircle2,
  HelpCircle,
  RefreshCw,
  Target,
  Zap,
} from 'lucide-react';
import { api } from '../api';

interface DrillsViewProps {
  initialTopic?: CourseTopicId | 'all';
  initialDrillType?: AccountingDrillType;
  focusMistakeTag?: string;
  onRefresh: () => void;
}

export const DrillsView: React.FC<DrillsViewProps> = ({
  initialTopic = 'all',
  initialDrillType = 'statement_impact',
  focusMistakeTag,
  onRefresh,
}) => {
  const [topicFilter, setTopicFilter] = useState<CourseTopicId | 'all'>(initialTopic);
  const [drillType, setDrillType] = useState<AccountingDrillType>(initialDrillType);
  const [activeMistakeTag, setActiveMistakeTag] = useState<string | undefined>(focusMistakeTag);
  const [seedNum, setSeedNum] = useState(1);

  const [selectedOpt, setSelectedOpt] = useState<string>('');
  const [numericText, setNumericText] = useState<string>('');
  const [cellTexts, setCellTexts] = useState<Record<string, string>>({});
  const [showHint, setShowHint] = useState(false);
  const [hasSubmittedOnce, setHasSubmittedOnce] = useState(false);
  const [grade, setGrade] = useState<DrillGradeResult | null>(null);
  const [sessionStats, setSessionStats] = useState({ solved: 0, partial: 0, total: 0 });

  useEffect(() => {
    setTopicFilter(initialTopic);
  }, [initialTopic]);

  useEffect(() => {
    setDrillType(initialDrillType);
    setActiveMistakeTag(focusMistakeTag);
    setSeedNum((s) => s + 1);
  }, [initialDrillType, focusMistakeTag]);

  const filteredDrills = useMemo(() => {
    if (topicFilter === 'all') return ACCOUNTING_DRILL_TYPES;
    const exact = ACCOUNTING_DRILL_TYPES.filter((d) => d.topic === topicFilter);
    return exact.length > 0 ? exact : ACCOUNTING_DRILL_TYPES;
  }, [topicFilter]);

  const question = useMemo(
    () => generateAccountingDrill(drillType, `s${seedNum}-${drillType}`, activeMistakeTag),
    [drillType, seedNum, activeMistakeTag],
  );

  useEffect(() => {
    setSelectedOpt('');
    setNumericText('');
    setCellTexts({});
    setShowHint(false);
    setHasSubmittedOnce(false);
    setGrade(null);
  }, [question.id]);

  async function handleSubmit() {
    const isRetry = hasSubmittedOnce;
    let res: DrillGradeResult;

    if (question.inputMode === 'multiple_choice') {
      res = gradeAccountingDrill(question, { selectedOptionId: selectedOpt });
    } else if (question.inputMode === 'numeric_fill') {
      res = gradeAccountingDrill(question, { numericCents: parseDollarInput(numericText) });
    } else {
      const cellCents: Record<string, number | null> = {};
      for (const c of question.cells ?? []) {
        cellCents[c.key] = parseDollarInput(cellTexts[c.key] ?? '');
      }
      res = gradeAccountingDrill(question, { cellCents });
    }

    setGrade(res);
    setHasSubmittedOnce(true);

    if (!isRetry) {
      setSessionStats((prev) => ({
        solved: prev.solved + (res.status === 'correct' ? 1 : 0),
        partial: prev.partial + (res.status === 'partial' ? 1 : 0),
        total: prev.total + 1,
      }));
    }

    const unlockMilestone =
      res.status === 'correct' && !showHint && !isRetry
        ? drillType === 'cfo_reconcile'
          ? 'reconcile_cfo_indirect'
          : drillType === 'interview_3stmt'
            ? 'interview_depreciation_walkthrough'
            : undefined
        : undefined;

    await api.recordAttempt({
      source: 'drill',
      topic: question.topic,
      itemKey: `${question.drillType}:${question.id}`,
      scoreFraction: res.scoreFraction,
      usedHint: showHint,
      isRetry,
      unlockMilestone,
    });

    if (res.status !== 'correct' && !isRetry && res.mistakePatternTag) {
      const answerSummary =
        question.inputMode === 'multiple_choice'
          ? question.options?.find((o) => o.id === selectedOpt)?.label ?? '(none selected)'
          : question.inputMode === 'numeric_fill'
            ? numericText || '(blank)'
            : JSON.stringify(cellTexts);

      await api.recordMistake({
        source: 'drill',
        topic: question.topic,
        patternTag: res.mistakePatternTag,
        title: question.title,
        originalFacts: question.prompt,
        userAnswer: answerSummary,
        correctTreatment: question.explanation,
      });
    }
    onRefresh();
  }

  function handleNextVariation() {
    setSeedNum((s) => s + 1);
  }

  return (
    <div className="stack-lg" style={{ maxWidth: 1120, margin: '0 auto' }}>
      {/* Header & Topic Filters */}
      <div className="panel stack-md">
        <div className="row-between">
          <div>
            <span className="badge badge-gold">Five-Minute Drills · Fresh Verified Variations</span>
            <h1 style={{ fontSize: 26, marginTop: 4 }}>Targeted Accounting Practice</h1>
          </div>
          <div className="row-wrap">
            <span className="badge badge-emerald mono">
              Session: {sessionStats.solved} exact · {sessionStats.partial} partial / {sessionStats.total} tried
            </span>
          </div>
        </div>

        {/* Filter by WSP Course Topic */}
        <div className="row-wrap">
          <button
            type="button"
            className={`btn btn-sm ${topicFilter === 'all' ? 'btn-primary' : ''}`}
            onClick={() => setTopicFilter('all')}
          >
            All Topics
          </button>
          {COURSE_TOPICS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`btn btn-sm ${topicFilter === t.id ? 'btn-primary' : ''}`}
              onClick={() => {
                setTopicFilter(t.id);
                setDrillType(t.recommendedDrill);
                setActiveMistakeTag(undefined);
              }}
            >
              {t.title}
            </button>
          ))}
        </div>

        {/* 7 Drill Type Selectors */}
        <div className="row-wrap">
          {filteredDrills.map((meta) => (
            <button
              key={meta.id}
              type="button"
              className={`btn btn-sm ${drillType === meta.id ? 'btn-emerald' : ''}`}
              onClick={() => {
                setDrillType(meta.id);
                setActiveMistakeTag(undefined);
              }}
              data-testid={`drill-type-${meta.id}`}
            >
              <Zap size={13} /> {meta.title} ({meta.estimatedMinutes}m)
            </button>
          ))}
        </div>
      </div>

      {/* Active Drill Card */}
      <div className="panel stack-md" data-testid="drill-card">
        <div className="row-between">
          <div className="row-wrap">
            <span className="badge badge-blue">{question.drillType.replace(/_/g, ' ')}</span>
            {activeMistakeTag && (
              <span className="badge badge-coral">
                <Target size={12} /> Targeting: {activeMistakeTag.replace(/_/g, ' ')}
              </span>
            )}
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={handleNextVariation}
            data-testid="drill-fresh-btn"
          >
            <RefreshCw size={14} /> Fresh Variation
          </button>
        </div>

        <h2 style={{ fontSize: 22 }}>{question.title}</h2>
        <p style={{ margin: 0, fontSize: 15.5 }}>{question.prompt}</p>
        <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          <strong>Assumptions:</strong> {question.assumptions}
        </div>

        {/* Structured Fact Table */}
        {question.factRows && question.factRows.length > 0 && (
          <div className="statement-card">
            <table className="stmt-table">
              <thead>
                <tr>
                  <th>Line Item</th>
                  <th className="num">{question.factRows.some((r) => r.period2) ? 'Period 1' : 'Amount'}</th>
                  {question.factRows.some((r) => r.period2) && <th className="num">Period 2</th>}
                </tr>
              </thead>
              <tbody>
                {question.factRows.map((row) => (
                  <tr key={row.label}>
                    <td>{row.label}</td>
                    <td className="num">{row.value}</td>
                    {question.factRows!.some((r) => r.period2) && <td className="num">{row.period2 ?? ''}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Input Mode 1: Editable Statement Cells */}
        {question.inputMode === 'statement_cells' && question.cells && (
          <div className="grid-2">
            {question.cells.map((cell) => (
              <label key={cell.key} className="panel-subtle stack-sm" style={{ gap: 5 }}>
                <div className="row-between">
                  <strong style={{ fontSize: 14 }}>{cell.label}</strong>
                  <span className="badge">{cell.statement}</span>
                </div>
                <input
                  type="text"
                  inputMode="decimal"
                  className="mono"
                  placeholder="e.g. 500 or -600"
                  value={cellTexts[cell.key] ?? ''}
                  onChange={(e) => setCellTexts((prev) => ({ ...prev, [cell.key]: e.target.value }))}
                  data-testid={`drill-cell-${cell.key}`}
                />
              </label>
            ))}
          </div>
        )}

        {/* Input Mode 2: Numeric Fill */}
        {question.inputMode === 'numeric_fill' && (
          <div className="row-wrap">
            <label className="stack-sm" style={{ minWidth: 260 }}>
              <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{question.numericLabel}</span>
              <input
                type="text"
                inputMode="decimal"
                className="mono"
                placeholder="Enter dollar amount"
                value={numericText}
                onChange={(e) => setNumericText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                data-testid="drill-numeric-input"
              />
            </label>
          </div>
        )}

        {/* Input Mode 3: Multiple Choice */}
        {question.inputMode === 'multiple_choice' && question.options && (
          <div className="stack-sm">
            {question.options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`btn ${selectedOpt === opt.id ? 'btn-primary' : ''}`}
                style={{ justifyContent: 'flex-start', textAlign: 'left', padding: '11px 14px' }}
                onClick={() => setSelectedOpt(opt.id)}
                data-testid={`drill-opt-${opt.id}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {/* Controls */}
        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSubmit}
            data-testid="drill-submit-btn"
          >
            Check Answer
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setShowHint(true)}
            data-testid="drill-hint-btn"
          >
            <HelpCircle size={15} /> Show Hint
          </button>
        </div>

        {showHint && (
          <div className="callout callout-blue" style={{ fontSize: 13.5 }}>
            <strong>Hint (tracked separately from independent solves):</strong> {question.hint}
          </div>
        )}

        {/* Graded Feedback with Partial Credit */}
        {grade && (
          <div
            className={`callout stack-sm ${
              grade.status === 'correct'
                ? 'callout-emerald'
                : grade.status === 'partial'
                  ? 'callout-gold'
                  : 'callout-coral'
            }`}
            data-testid="drill-feedback"
          >
            <div className="row-between">
              <strong style={{ fontSize: 16, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                {grade.status === 'correct' && <CheckCircle2 size={18} color="var(--accent-emerald)" />}
                {grade.headline}
              </strong>
              <span className="badge mono">{Math.round(grade.scoreFraction * 100)}% score</span>
            </div>
            {grade.details.map((d, i) => (
              <div key={i} style={{ fontSize: 13.5 }}>
                {d}
              </div>
            ))}
            <div className="row-wrap" style={{ marginTop: 4 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleNextVariation}
                data-testid="drill-next-variation-btn"
              >
                <RefreshCw size={14} /> Try Fresh Variation
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
