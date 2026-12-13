import React, { useState } from 'react';
import {
  AccountingDrillType,
  DEMONSTRATED_MILESTONES,
} from '@ledger-studio/accounting-engine';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  RefreshCw,
  Target,
  Upload,
} from 'lucide-react';
import { api, MistakeRow, ProgressSummary } from '../api';

interface ReviewViewProps {
  progress: ProgressSummary;
  mistakes: MistakeRow[];
  dbPath: string;
  onLaunchDrill: (drillType: AccountingDrillType, patternTag?: string) => void;
  onRefresh: () => void;
}

export const ReviewView: React.FC<ReviewViewProps> = ({
  progress,
  mistakes,
  dbPath,
  onLaunchDrill,
  onRefresh,
}) => {
  const [importText, setImportText] = useState('');
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [replayingId, setReplayingId] = useState<number | null>(null);

  const unlockedSet = new Set(progress.unlockedMilestones);

  async function handleResolveMistake(id: number) {
    await api.resolveMistake(id);
    setReplayingId(null);
    onRefresh();
  }

  async function handleExport() {
    setBackupError(null);
    setBackupMessage(null);
    try {
      const bundle = await api.exportBackup();
      const json = JSON.stringify(bundle, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ledger-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupMessage('Exported versioned JSON backup (schemaVersion 1).');
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleImport() {
    setBackupError(null);
    setBackupMessage(null);
    try {
      const parsed = JSON.parse(importText);
      const res = await api.importBackup(parsed);
      setBackupMessage(
        `Restored backup cleanly (${res.importedSubmissions} close submissions, ${res.importedMistakes} mistakes, ${res.importedMilestones} milestones).`,
      );
      setImportText('');
      onRefresh();
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Invalid JSON backup payload.');
    }
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImportText(String(reader.result ?? ''));
    reader.readAsText(file);
  }

  return (
    <div className="stack-lg" style={{ maxWidth: 1120, margin: '0 auto' }}>
      {/* Progress Overview: Independent vs Hinted vs Retries */}
      <div className="panel stack-md">
        <div className="row-between">
          <div>
            <span className="badge badge-gold">Review & Mistake Notebook</span>
            <h1 style={{ fontSize: 26, marginTop: 4 }}>Honest Skill Progress & Mistake Patterns</h1>
          </div>
          <span className="badge badge-emerald mono">
            {progress.unlockedMilestones.length} / {DEMONSTRATED_MILESTONES.length} Milestones
          </span>
        </div>

        <p style={{ margin: 0, fontSize: 14.5, color: 'var(--text-secondary)' }}>
          {progress.progressMessage}
        </p>

        <div className="grid-3">
          <div className="panel-subtle stack-sm">
            <span style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Independent Attempts (No Hint)
            </span>
            <strong className="mono" style={{ fontSize: 26, color: 'var(--accent-emerald)' }}>
              {progress.independentAttempts}
            </strong>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Avg Accuracy: <strong className="mono">{progress.independentAvgScorePct}%</strong>
            </span>
          </div>

          <div className="panel-subtle stack-sm">
            <span style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Hinted Attempts (Tracked Separately)
            </span>
            <strong className="mono" style={{ fontSize: 26, color: 'var(--accent-blue)' }}>
              {progress.hintedAttempts}
            </strong>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Never inflates independent mastery
            </span>
          </div>

          <div className="panel-subtle stack-sm">
            <span style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Exact Retries
            </span>
            <strong className="mono" style={{ fontSize: 26, color: 'var(--accent-gold)' }}>
              {progress.retryAttempts}
            </strong>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Solve a fresh variation to earn mastery
            </span>
          </div>
        </div>
      </div>

      {/* Grouped Recurring Mistake Patterns */}
      <div className="panel stack-md">
        <div className="row-wrap">
          <AlertTriangle size={19} color="var(--accent-coral)" />
          <h2 style={{ fontSize: 20 }}>Recurring Mistake Patterns</h2>
        </div>

        {progress.mistakePatterns.length === 0 ? (
          <div className="callout callout-emerald" style={{ fontSize: 14 }}>
            No unresolved recurring mistake patterns right now! Mistakes from Monthly Closes or 5-Minute Drills will
            automatically group here so you can drill the exact pattern.
          </div>
        ) : (
          <div className="stack-sm">
            {progress.mistakePatterns.map((pat) => (
              <div key={pat.tag} className="callout callout-coral row-between" data-testid={`pattern-${pat.tag}`}>
                <div className="stack-sm" style={{ gap: 3 }}>
                  <div className="row-wrap">
                    <strong>{pat.title}</strong>
                    <span className="badge badge-coral mono">{pat.count}×</span>
                  </div>
                  <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>{pat.summary}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onLaunchDrill(pat.recommendedDrill, pat.tag)}
                  data-testid={`drill-pattern-${pat.tag}`}
                >
                  <Target size={14} /> Drill This Pattern (5 min)
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Mistake Notebook (Individual Saved Entries with Replay!) */}
      <div className="panel stack-md" data-testid="mistake-notebook">
        <div className="row-between">
          <h2 style={{ fontSize: 20 }}>Mistake Notebook ({mistakes.length})</h2>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Original facts · Your entry · Exact GAAP treatment
          </span>
        </div>

        {mistakes.length === 0 ? (
          <div className="panel-subtle" style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
            Your Mistake Notebook is empty. Try submitting a common accounting trap in Month 1 Close or taking a
            5-Minute Drill to see errors captured and grouped automatically!
          </div>
        ) : (
          <div className="stack-sm">
            {mistakes.map((m) => (
              <div
                key={m.id}
                className={`panel-subtle stack-sm ${m.replayedSolved ? 'callout-emerald' : ''}`}
                data-testid={`mistake-row-${m.id}`}
              >
                <div className="row-between">
                  <div className="row-wrap">
                    <strong>{m.title}</strong>
                    <span className="badge badge-blue">{m.source}</span>
                    <span className={`badge ${m.replayedSolved ? 'badge-emerald' : 'badge-coral'}`}>
                      {m.replayedSolved ? 'Replayed & Resolved' : 'Open to Replay'}
                    </span>
                  </div>
                  <div className="row-wrap">
                    {!m.replayedSolved && (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => setReplayingId(replayingId === m.id ? null : m.id)}
                        data-testid={`replay-mistake-${m.id}`}
                      >
                        <RefreshCw size={13} /> Replay Mistake
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onLaunchDrill('repair_entry', m.patternTag)}
                      data-testid={`similar-drill-${m.id}`}
                    >
                      <Target size={13} /> Fresh Variation Drill
                    </button>
                  </div>
                </div>

                <div style={{ fontSize: 13.5 }}>
                  <strong>Original Facts:</strong> {m.originalFacts}
                </div>
                <div style={{ fontSize: 13.5, color: 'var(--accent-coral)' }}>
                  <strong>What Went Wrong:</strong> {m.userAnswer}
                </div>

                {replayingId === m.id ? (
                  <div className="callout callout-gold stack-sm">
                    <div style={{ fontSize: 13.5 }}>
                      <strong>Walkthrough Verification:</strong> Review the correct U.S. GAAP treatment below, verify you
                      can explain which statement lines change, then mark resolved — or launch a fresh variation drill!
                    </div>
                    <div style={{ fontSize: 13.5, color: 'var(--accent-emerald)' }}>
                      <strong>Correct GAAP Treatment:</strong> {m.correctTreatment}
                    </div>
                    <div className="row-wrap">
                      <button
                        type="button"
                        className="btn btn-emerald btn-sm"
                        onClick={() => handleResolveMistake(m.id)}
                        data-testid={`resolve-mistake-${m.id}`}
                      >
                        <CheckCircle2 size={14} /> I Understand — Mark Replayed & Resolved
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                    <strong>Correct GAAP Treatment:</strong> {m.correctTreatment}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Earned Milestones */}
      <div className="panel stack-sm">
        <h2 style={{ fontSize: 19 }}>Earned Milestones</h2>
        <div className="grid-2">
          {DEMONSTRATED_MILESTONES.map((ms) => {
            const done = ms.requiredKeys.every((k) => unlockedSet.has(k));
            return (
              <div key={ms.id} className={`callout ${done ? 'callout-emerald' : ''}`} style={{ display: 'flex', gap: 10 }}>
                <CheckCircle2
                  size={18}
                  color={done ? 'var(--accent-emerald)' : 'var(--text-muted)'}
                  style={{ flexShrink: 0, marginTop: 2 }}
                />
                <div>
                  <strong style={{ fontSize: 14 }}>{ms.title}</strong>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{ms.requirementText}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Local Storage, Versioned Export & Validated Restore */}
      <div className="panel stack-md">
        <div className="row-between">
          <div className="row-wrap">
            <Database size={18} color="var(--accent-gold)" />
            <h2 style={{ fontSize: 19 }}>Local Storage, Backup & Restore</h2>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleExport}
            data-testid="backup-export-btn"
          >
            <Download size={14} /> Export JSON Backup (v1)
          </button>
        </div>

        <div className="panel-subtle" style={{ fontSize: 13 }}>
          <strong>Local SQLite Database Path:</strong>{' '}
          <code className="mono" style={{ color: 'var(--accent-gold)' }}>
            {dbPath}
          </code>
        </div>

        <div className="stack-sm">
          <strong style={{ fontSize: 14 }}>Restore from Versioned JSON Backup</strong>
          <div className="row-wrap">
            <input type="file" accept=".json,application/json" onChange={handleFileUpload} />
          </div>
          <textarea
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='Paste exported JSON backup ({"schemaVersion": 1, ...}) here to validate and restore…'
            className="mono"
            style={{ fontSize: 12 }}
            data-testid="backup-import-textarea"
          />
          <div>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!importText.trim()}
              onClick={handleImport}
              data-testid="backup-import-btn"
            >
              <Upload size={14} /> Validate & Restore Backup
            </button>
          </div>
          {backupMessage && <div className="callout callout-emerald" style={{ fontSize: 13 }}>{backupMessage}</div>}
          {backupError && <div className="callout callout-coral" style={{ fontSize: 13 }}>{backupError}</div>}
        </div>
      </div>
    </div>
  );
};
