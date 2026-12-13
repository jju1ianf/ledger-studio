import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  AccountBalances,
  AccountingMistakePattern,
  CourseTopicId,
  JournalEntry,
  MONTHLY_CLOSE_CHAPTERS,
  PeriodFinancialStatements,
  rollOpeningBalances,
  summarizeAccountingMistakes,
} from '@ledger-studio/accounting-engine';

export const SCHEMA_VERSION = 1;

export interface ResumeState {
  hasStarted: boolean;
  section: 'home' | 'first_sale' | 'guided' | 'close' | 'drills' | 'cases' | 'review';
  label: string;
  stateJson: Record<string, unknown>;
  updatedAt: string;
}

export interface CloseDraftRow {
  chapterNumber: number;
  entries: JournalEntry[];
  updatedAt: string;
}

export interface CloseSubmissionRow {
  submissionId: string;
  chapterNumber: number;
  version: number;
  isPerfect: boolean;
  openingBalances: AccountBalances;
  entries: JournalEntry[];
  statements: PeriodFinancialStatements;
  issues: unknown[];
  createdAt: string;
}

export interface PracticeAttemptRow {
  id: number;
  source: 'first_sale' | 'guided' | 'close' | 'drill' | 'case';
  topic: CourseTopicId;
  itemKey: string;
  scoreFraction: number;
  usedHint: boolean;
  isRetry: boolean;
  detail: Record<string, unknown>;
  createdAt: string;
}

export interface MistakeNotebookRow {
  id: number;
  source: string;
  topic: CourseTopicId;
  patternTag: string;
  title: string;
  originalFacts: string;
  userAnswer: string;
  correctTreatment: string;
  replayedSolved: boolean;
  createdAt: string;
}

export class LedgerDatabase {
  public readonly dbPath: string;
  private db: DatabaseSync;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    if (dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
    }
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS schema_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS resume_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        has_started INTEGER NOT NULL DEFAULT 0,
        section TEXT NOT NULL DEFAULT 'home',
        label TEXT NOT NULL DEFAULT 'Work through my first sale',
        state_json TEXT NOT NULL DEFAULT '{}',
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS checkpoints (
        key TEXT PRIMARY KEY,
        status TEXT NOT NULL DEFAULT 'in_progress',
        data_json TEXT NOT NULL DEFAULT '{}',
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS milestones (
        milestone_key TEXT PRIMARY KEY,
        unlocked_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS close_drafts (
        chapter_number INTEGER PRIMARY KEY,
        entries_json TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS close_submissions (
        submission_id TEXT PRIMARY KEY,
        chapter_number INTEGER NOT NULL,
        version INTEGER NOT NULL,
        is_perfect INTEGER NOT NULL DEFAULT 0,
        opening_balances_json TEXT NOT NULL,
        entries_json TEXT NOT NULL,
        statements_json TEXT NOT NULL,
        issues_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS practice_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source TEXT NOT NULL,
        topic TEXT NOT NULL,
        item_key TEXT NOT NULL,
        score_fraction REAL NOT NULL,
        used_hint INTEGER NOT NULL DEFAULT 0,
        is_retry INTEGER NOT NULL DEFAULT 0,
        detail_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS mistakes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source TEXT NOT NULL,
        topic TEXT NOT NULL,
        pattern_tag TEXT NOT NULL,
        title TEXT NOT NULL,
        original_facts TEXT NOT NULL,
        user_answer TEXT NOT NULL,
        correct_treatment TEXT NOT NULL,
        replayed_solved INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_close_sub_ch ON close_submissions(chapter_number, version DESC);
      CREATE INDEX IF NOT EXISTS idx_mistakes_tag ON mistakes(pattern_tag);
    `);

    const now = new Date().toISOString();
    this.db.prepare(`INSERT OR IGNORE INTO schema_meta (key, value) VALUES ('schema_version', ?)`).run(String(SCHEMA_VERSION));
    this.db
      .prepare(
        `INSERT OR IGNORE INTO resume_state (id, has_started, section, label, state_json, updated_at)
         VALUES (1, 0, 'home', 'Work through my first sale', '{}', ?)`,
      )
      .run(now);
  }

  public close(): void {
    this.db.close();
  }

  public getResumeState(): ResumeState {
    const r = this.db.prepare('SELECT * FROM resume_state WHERE id = 1').get() as Record<string, unknown>;
    return {
      hasStarted: Boolean(r.has_started),
      section: r.section as ResumeState['section'],
      label: String(r.label),
      stateJson: JSON.parse(String(r.state_json || '{}')),
      updatedAt: String(r.updated_at),
    };
  }

  public updateResumeState(patch: Partial<Omit<ResumeState, 'updatedAt'>>): ResumeState {
    const cur = this.getResumeState();
    const next: ResumeState = {
      hasStarted: patch.hasStarted ?? cur.hasStarted,
      section: patch.section ?? cur.section,
      label: patch.label ?? cur.label,
      stateJson: patch.stateJson ?? cur.stateJson,
      updatedAt: new Date().toISOString(),
    };
    this.db
      .prepare(
        `UPDATE resume_state SET has_started = ?, section = ?, label = ?, state_json = ?, updated_at = ? WHERE id = 1`,
      )
      .run(next.hasStarted ? 1 : 0, next.section, next.label, JSON.stringify(next.stateJson), next.updatedAt);
    return next;
  }

  public saveCheckpoint(key: string, status: string, data: Record<string, unknown>): void {
    this.db
      .prepare(
        `INSERT INTO checkpoints (key, status, data_json, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET status = excluded.status, data_json = excluded.data_json, updated_at = excluded.updated_at`,
      )
      .run(key, status, JSON.stringify(data), new Date().toISOString());
  }

  public getCheckpoint(key: string): { key: string; status: string; data: Record<string, unknown>; updatedAt: string } | null {
    const r = this.db.prepare('SELECT * FROM checkpoints WHERE key = ?').get(key) as Record<string, unknown> | undefined;
    if (!r) return null;
    return {
      key: String(r.key),
      status: String(r.status),
      data: JSON.parse(String(r.data_json || '{}')),
      updatedAt: String(r.updated_at),
    };
  }

  public listCheckpoints() {
    const rows = this.db.prepare('SELECT * FROM checkpoints').all() as Record<string, unknown>[];
    return rows.map((r) => ({
      key: String(r.key),
      status: String(r.status),
      data: JSON.parse(String(r.data_json || '{}')),
      updatedAt: String(r.updated_at),
    }));
  }

  public unlockMilestone(key: string): void {
    this.db
      .prepare(`INSERT OR IGNORE INTO milestones (milestone_key, unlocked_at) VALUES (?, ?)`)
      .run(key, new Date().toISOString());
  }

  public listMilestones(): string[] {
    const rows = this.db.prepare('SELECT milestone_key FROM milestones').all() as { milestone_key: string }[];
    return rows.map((r) => r.milestone_key);
  }

  public saveCloseDraft(chapterNumber: number, entries: JournalEntry[]): CloseDraftRow {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO close_drafts (chapter_number, entries_json, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(chapter_number) DO UPDATE SET entries_json = excluded.entries_json, updated_at = excluded.updated_at`,
      )
      .run(chapterNumber, JSON.stringify(entries), now);
    return { chapterNumber, entries, updatedAt: now };
  }

  public getCloseDraft(chapterNumber: number): CloseDraftRow | null {
    const r = this.db.prepare('SELECT * FROM close_drafts WHERE chapter_number = ?').get(chapterNumber) as
      | Record<string, unknown>
      | undefined;
    if (!r) return null;
    return {
      chapterNumber: Number(r.chapter_number),
      entries: JSON.parse(String(r.entries_json || '[]')),
      updatedAt: String(r.updated_at),
    };
  }

  public saveCloseSubmission(input: Omit<CloseSubmissionRow, 'version' | 'createdAt'> & { version?: number; createdAt?: string }): CloseSubmissionRow {
    const prev = this.listCloseSubmissions(input.chapterNumber);
    const version = input.version ?? (prev.length > 0 ? prev[0].version + 1 : 1);
    const createdAt = input.createdAt ?? new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO close_submissions (submission_id, chapter_number, version, is_perfect, opening_balances_json, entries_json, statements_json, issues_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.submissionId,
        input.chapterNumber,
        version,
        input.isPerfect ? 1 : 0,
        JSON.stringify(input.openingBalances),
        JSON.stringify(input.entries),
        JSON.stringify(input.statements),
        JSON.stringify(input.issues),
        createdAt,
      );
    return { ...input, version, createdAt };
  }

  public listCloseSubmissions(chapterNumber?: number): CloseSubmissionRow[] {
    const rows = (chapterNumber !== undefined
      ? this.db
          .prepare('SELECT * FROM close_submissions WHERE chapter_number = ? ORDER BY version DESC')
          .all(chapterNumber)
      : this.db.prepare('SELECT * FROM close_submissions ORDER BY chapter_number ASC, version DESC').all()) as Record<
      string,
      unknown
    >[];
    return rows.map((r) => ({
      submissionId: String(r.submission_id),
      chapterNumber: Number(r.chapter_number),
      version: Number(r.version),
      isPerfect: Boolean(r.is_perfect),
      openingBalances: JSON.parse(String(r.opening_balances_json || '{}')),
      entries: JSON.parse(String(r.entries_json || '[]')),
      statements: JSON.parse(String(r.statements_json || '{}')),
      issues: JSON.parse(String(r.issues_json || '[]')),
      createdAt: String(r.created_at),
    }));
  }

  /** Compute opening balances for chapter N: rolls forward from latest clean submission of chapter N-1 if available */
  public getOpeningBalancesForChapter(chapterNumber: number): AccountBalances {
    const chapter = MONTHLY_CLOSE_CHAPTERS.find((c) => c.chapterNumber === chapterNumber);
    if (!chapter) throw new Error(`Unknown chapter ${chapterNumber}`);
    if (chapterNumber > 1) {
      const prevSubs = this.listCloseSubmissions(chapterNumber - 1);
      const latestGood = prevSubs.find((s) => s.isPerfect) ?? prevSubs[0];
      if (latestGood) {
        return rollOpeningBalances(latestGood.statements);
      }
    }
    return { ...chapter.defaultOpeningBalances };
  }

  public recordAttempt(input: {
    source: PracticeAttemptRow['source'];
    topic: CourseTopicId;
    itemKey: string;
    scoreFraction: number;
    usedHint: boolean;
    isRetry?: boolean;
    detail?: Record<string, unknown>;
  }): PracticeAttemptRow {
    const existing = this.db
      .prepare('SELECT COUNT(*) AS cnt FROM practice_attempts WHERE source = ? AND item_key = ?')
      .get(input.source, input.itemKey) as { cnt: number };
    const isRetry = Boolean(input.isRetry) || Number(existing?.cnt ?? 0) > 0;
    const now = new Date().toISOString();
    const res = this.db
      .prepare(
        `INSERT INTO practice_attempts (source, topic, item_key, score_fraction, used_hint, is_retry, detail_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.source,
        input.topic,
        input.itemKey,
        input.scoreFraction,
        input.usedHint ? 1 : 0,
        isRetry ? 1 : 0,
        JSON.stringify(input.detail ?? {}),
        now,
      );
    return {
      id: Number(res.lastInsertRowid),
      source: input.source,
      topic: input.topic,
      itemKey: input.itemKey,
      scoreFraction: input.scoreFraction,
      usedHint: input.usedHint,
      isRetry,
      detail: input.detail ?? {},
      createdAt: now,
    };
  }

  public listAttempts(): PracticeAttemptRow[] {
    const rows = this.db
      .prepare('SELECT * FROM practice_attempts ORDER BY created_at DESC LIMIT 1000')
      .all() as Record<string, unknown>[];
    return rows.map((r) => ({
      id: Number(r.id),
      source: r.source as PracticeAttemptRow['source'],
      topic: r.topic as CourseTopicId,
      itemKey: String(r.item_key),
      scoreFraction: Number(r.score_fraction),
      usedHint: Boolean(r.used_hint),
      isRetry: Boolean(r.is_retry),
      detail: JSON.parse(String(r.detail_json || '{}')),
      createdAt: String(r.created_at),
    }));
  }

  public recordMistake(input: Omit<MistakeNotebookRow, 'id' | 'replayedSolved' | 'createdAt'>): MistakeNotebookRow {
    const now = new Date().toISOString();
    const res = this.db
      .prepare(
        `INSERT INTO mistakes (source, topic, pattern_tag, title, original_facts, user_answer, correct_treatment, replayed_solved, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      )
      .run(
        input.source,
        input.topic,
        input.patternTag,
        input.title,
        input.originalFacts,
        input.userAnswer,
        input.correctTreatment,
        now,
      );
    return {
      id: Number(res.lastInsertRowid),
      ...input,
      replayedSolved: false,
      createdAt: now,
    };
  }

  public markMistakeReplayedSolved(id: number): void {
    this.db.prepare('UPDATE mistakes SET replayed_solved = 1 WHERE id = ?').run(id);
  }

  public listMistakes(): MistakeNotebookRow[] {
    const rows = this.db.prepare('SELECT * FROM mistakes ORDER BY created_at DESC LIMIT 300').all() as Record<
      string,
      unknown
    >[];
    return rows.map((r) => ({
      id: Number(r.id),
      source: String(r.source),
      topic: r.topic as CourseTopicId,
      patternTag: String(r.pattern_tag),
      title: String(r.title),
      originalFacts: String(r.original_facts),
      userAnswer: String(r.user_answer),
      correctTreatment: String(r.correct_treatment),
      replayedSolved: Boolean(r.replayed_solved),
      createdAt: String(r.created_at),
    }));
  }

  public getProgressSummary(): {
    unlockedMilestones: string[];
    independentAttempts: number;
    independentAvgScorePct: number;
    hintedAttempts: number;
    retryAttempts: number;
    mistakePatterns: AccountingMistakePattern[];
    progressMessage: string;
    topRecommendedPattern: AccountingMistakePattern | null;
  } {
    const attempts = this.listAttempts();
    const independent = attempts.filter((a) => !a.usedHint && !a.isRetry);
    const hinted = attempts.filter((a) => a.usedHint && !a.isRetry);
    const retries = attempts.filter((a) => a.isRetry);
    const indAvg =
      independent.length > 0
        ? Math.round((independent.reduce((s, a) => s + a.scoreFraction, 0) / independent.length) * 100)
        : 0;

    const unresolvedMistakes = this.listMistakes().filter((m) => !m.replayedSolved);
    const allMistakes = this.listMistakes();
    const patterns = summarizeAccountingMistakes(unresolvedMistakes.length > 0 ? unresolvedMistakes : allMistakes);
    const top = patterns[0] ?? null;

    let progressMessage: string;
    if (attempts.length === 0 && allMistakes.length === 0) {
      progressMessage = 'Start with your first two-month laptop sale to see how one event flows across all three financial statements.';
    } else if (top) {
      progressMessage = `${top.summary} Spend 5 minutes on a targeted drill to lock it in.`;
    } else {
      progressMessage = `Strong independent work across ${independent.length} unhinted exercise${independent.length === 1 ? '' : 's'} (${indAvg}% average score). Ready for your next monthly close or analyst case.`;
    }

    return {
      unlockedMilestones: this.listMilestones(),
      independentAttempts: independent.length,
      independentAvgScorePct: indAvg,
      hintedAttempts: hinted.length,
      retryAttempts: retries.length,
      mistakePatterns: patterns,
      progressMessage,
      topRecommendedPattern: top,
    };
  }

  public exportAllData() {
    return {
      app: 'ledger-studio',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data: {
        resumeState: this.getResumeState(),
        checkpoints: this.listCheckpoints(),
        milestones: this.listMilestones(),
        closeDrafts: MONTHLY_CLOSE_CHAPTERS.map((c) => this.getCloseDraft(c.chapterNumber)).filter(Boolean),
        closeSubmissions: this.listCloseSubmissions(),
        attempts: this.listAttempts(),
        mistakes: this.listMistakes(),
      },
    };
  }

  public importAllData(raw: unknown): { importedSubmissions: number; importedMistakes: number; importedMilestones: number } {
    if (!raw || typeof raw !== 'object') throw new Error('Backup payload must be a JSON object.');
    const obj = raw as Record<string, unknown>;
    if (obj.app !== 'ledger-studio') throw new Error('Invalid backup: expected app === "ledger-studio".');
    if (obj.schemaVersion !== SCHEMA_VERSION) {
      throw new Error(`Unsupported schemaVersion: expected ${SCHEMA_VERSION}, got ${String(obj.schemaVersion)}.`);
    }
    const data = obj.data as Record<string, unknown>;
    if (!data || !data.resumeState || !Array.isArray(data.milestones) || !Array.isArray(data.mistakes)) {
      throw new Error('Invalid backup structure: missing required fields.');
    }

    this.db.exec('BEGIN TRANSACTION');
    try {
      this.db.exec('DELETE FROM checkpoints');
      this.db.exec('DELETE FROM milestones');
      this.db.exec('DELETE FROM close_drafts');
      this.db.exec('DELETE FROM close_submissions');
      this.db.exec('DELETE FROM practice_attempts');
      this.db.exec('DELETE FROM mistakes');

      const rs = data.resumeState as ResumeState;
      this.updateResumeState({
        hasStarted: Boolean(rs.hasStarted),
        section: rs.section || 'home',
        label: rs.label || 'Resume',
        stateJson: rs.stateJson ?? {},
      });

      if (Array.isArray(data.checkpoints)) {
        for (const cp of data.checkpoints as { key: string; status: string; data: Record<string, unknown> }[]) {
          this.saveCheckpoint(cp.key, cp.status, cp.data ?? {});
        }
      }
      for (const m of data.milestones as string[]) {
        this.unlockMilestone(String(m));
      }
      if (Array.isArray(data.closeDrafts)) {
        for (const d of data.closeDrafts as CloseDraftRow[]) {
          if (d) this.saveCloseDraft(d.chapterNumber, d.entries ?? []);
        }
      }
      if (Array.isArray(data.closeSubmissions)) {
        for (const s of data.closeSubmissions as CloseSubmissionRow[]) {
          this.saveCloseSubmission(s);
        }
      }
      if (Array.isArray(data.attempts)) {
        for (const a of data.attempts as PracticeAttemptRow[]) {
          this.recordAttempt({
            source: a.source,
            topic: a.topic,
            itemKey: a.itemKey,
            scoreFraction: a.scoreFraction,
            usedHint: a.usedHint,
            isRetry: a.isRetry,
            detail: a.detail,
          });
        }
      }
      for (const m of data.mistakes as MistakeNotebookRow[]) {
        const created = this.recordMistake({
          source: m.source,
          topic: m.topic,
          patternTag: m.patternTag,
          title: m.title,
          originalFacts: m.originalFacts,
          userAnswer: m.userAnswer,
          correctTreatment: m.correctTreatment,
        });
        if (m.replayedSolved) this.markMistakeReplayedSolved(created.id);
      }

      this.db.exec('COMMIT');
      return {
        importedSubmissions: Array.isArray(data.closeSubmissions) ? data.closeSubmissions.length : 0,
        importedMistakes: (data.mistakes as unknown[]).length,
        importedMilestones: (data.milestones as unknown[]).length,
      };
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }
}
