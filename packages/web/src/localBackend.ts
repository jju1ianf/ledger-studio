import {
  AccountBalances,
  CourseTopicId,
  JournalEntry,
  MONTHLY_CLOSE_CHAPTERS,
  PeriodFinancialStatements,
  buildPeriodStatements,
  compareStatementVersions,
  evaluateMonthlyClose,
  rollOpeningBalances,
  summarizeAccountingMistakes,
} from '@ledger-studio/accounting-engine';
import type {
  BootstrapResponse,
  CheckpointRow,
  CloseChapterResponse,
  CloseSubmissionClient,
  MistakeRow,
  ProgressSummary,
  ResumeState,
} from './api';

const STORAGE_KEY = 'ledger_studio_local_store_v1';

interface LocalAttempt {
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

interface LocalStore {
  resumeState: ResumeState;
  checkpoints: Record<string, CheckpointRow>;
  milestones: string[];
  closeDrafts: Record<number, { entries: JournalEntry[]; updatedAt: string }>;
  closeSubmissions: CloseSubmissionClient[];
  attempts: LocalAttempt[];
  mistakes: MistakeRow[];
  nextId: number;
}

function defaultStore(): LocalStore {
  return {
    resumeState: {
      hasStarted: false,
      section: 'home',
      label: 'Work through my first sale',
      stateJson: {},
      updatedAt: new Date().toISOString(),
    },
    checkpoints: {},
    milestones: [],
    closeDrafts: {},
    closeSubmissions: [],
    attempts: [],
    mistakes: [],
    nextId: 1,
  };
}

function loadStore(): LocalStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultStore();
    const parsed = JSON.parse(raw) as Partial<LocalStore>;
    return {
      ...defaultStore(),
      ...parsed,
    };
  } catch {
    return defaultStore();
  }
}

function saveStore(store: LocalStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota edge cases
  }
}

function computeProgress(store: LocalStore): ProgressSummary {
  const independent = store.attempts.filter((a) => !a.usedHint && !a.isRetry);
  const hinted = store.attempts.filter((a) => a.usedHint && !a.isRetry);
  const retries = store.attempts.filter((a) => a.isRetry);

  const avgPct =
    independent.length > 0
      ? Math.round((independent.reduce((s, a) => s + a.scoreFraction, 0) / independent.length) * 100)
      : 0;

  const openMistakes = store.mistakes.filter((m) => !m.replayedSolved);
  const patterns = summarizeAccountingMistakes(openMistakes);
  const top = patterns[0] ?? null;

  let progressMessage =
    'Start with your first two-month laptop sale to see how one event flows across all three financial statements.';
  if (top) {
    progressMessage = `${top.summary} Tap “Drill This Mistake” for a 5-minute targeted fix.`;
  } else if (independent.length > 0) {
    progressMessage = `You completed ${independent.length} independent exercise${independent.length === 1 ? '' : 's'} at ${avgPct}% accuracy (${store.milestones.length} milestone${store.milestones.length === 1 ? '' : 's'} earned).`;
  }

  return {
    unlockedMilestones: [...store.milestones],
    independentAttempts: independent.length,
    independentAvgScorePct: avgPct,
    hintedAttempts: hinted.length,
    retryAttempts: retries.length,
    mistakePatterns: patterns,
    progressMessage,
    topRecommendedPattern: top,
  };
}

function resolveOpeningBalances(store: LocalStore, chapterNumber: number): AccountBalances {
  const chapter = MONTHLY_CLOSE_CHAPTERS.find((c) => c.chapterNumber === chapterNumber);
  if (!chapter) throw new Error(`Unknown close chapter ${chapterNumber}`);
  if (chapterNumber > 1) {
    const prevSubs = store.closeSubmissions
      .filter((s) => s.chapterNumber === chapterNumber - 1)
      .sort((a, b) => b.version - a.version);
    const bestPrev = prevSubs.find((s) => s.isPerfect) ?? prevSubs[0];
    if (bestPrev) {
      return rollOpeningBalances(bestPrev.statements);
    }
  }
  return chapter.defaultOpeningBalances;
}

export const localBackend = {
  async bootstrap(): Promise<BootstrapResponse> {
    const store = loadStore();
    return {
      resumeState: store.resumeState,
      checkpoints: Object.values(store.checkpoints),
      progress: computeProgress(store),
      mistakes: [...store.mistakes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      dbPath: 'On-device Browser Storage (Offline PWA · Export JSON to sync with laptop)',
    };
  },

  async updateResume(patch: Partial<ResumeState>): Promise<ResumeState> {
    const store = loadStore();
    store.resumeState = {
      ...store.resumeState,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);
    return store.resumeState;
  },

  async saveCheckpoint(
    key: string,
    body: { status: string; data?: Record<string, unknown>; unlockMilestone?: string },
  ): Promise<{ ok: boolean; milestones: string[] }> {
    const store = loadStore();
    store.checkpoints[key] = {
      key,
      status: body.status,
      data: body.data ?? {},
      updatedAt: new Date().toISOString(),
    };
    if (body.unlockMilestone && !store.milestones.includes(body.unlockMilestone)) {
      store.milestones.push(body.unlockMilestone);
    }
    saveStore(store);
    return { ok: true, milestones: [...store.milestones] };
  },

  async recordAttempt(body: {
    source: 'first_sale' | 'guided' | 'close' | 'drill' | 'case';
    topic: CourseTopicId;
    itemKey: string;
    scoreFraction: number;
    usedHint: boolean;
    isRetry?: boolean;
    unlockMilestone?: string;
    detail?: Record<string, unknown>;
  }): Promise<{ progress: ProgressSummary }> {
    const store = loadStore();
    const isRetry =
      body.isRetry ?? store.attempts.some((a) => a.itemKey === body.itemKey);
    store.attempts.unshift({
      id: store.nextId++,
      source: body.source,
      topic: body.topic,
      itemKey: body.itemKey,
      scoreFraction: body.scoreFraction,
      usedHint: body.usedHint,
      isRetry,
      detail: body.detail ?? {},
      createdAt: new Date().toISOString(),
    });
    if (body.unlockMilestone && !body.usedHint && !isRetry && !store.milestones.includes(body.unlockMilestone)) {
      store.milestones.push(body.unlockMilestone);
    }
    saveStore(store);
    return { progress: computeProgress(store) };
  },

  async recordMistake(body: {
    source: string;
    topic: CourseTopicId;
    patternTag: string;
    title: string;
    originalFacts: string;
    userAnswer: string;
    correctTreatment: string;
  }): Promise<{ mistake: MistakeRow; progress: ProgressSummary }> {
    const store = loadStore();
    const mistake: MistakeRow = {
      id: store.nextId++,
      ...body,
      replayedSolved: false,
      createdAt: new Date().toISOString(),
    };
    store.mistakes.unshift(mistake);
    saveStore(store);
    return { mistake, progress: computeProgress(store) };
  },

  async resolveMistake(id: number): Promise<{ ok: boolean; mistakes: MistakeRow[]; progress: ProgressSummary }> {
    const store = loadStore();
    const row = store.mistakes.find((m) => m.id === id);
    if (row) row.replayedSolved = true;
    saveStore(store);
    return {
      ok: true,
      mistakes: [...store.mistakes],
      progress: computeProgress(store),
    };
  },

  async getCloseChapter(ch: number): Promise<CloseChapterResponse> {
    const store = loadStore();
    const chapter = MONTHLY_CLOSE_CHAPTERS.find((c) => c.chapterNumber === ch);
    if (!chapter) throw new Error(`Unknown close chapter ${ch}`);

    const openingBalances = resolveOpeningBalances(store, ch);
    const draftEntries = store.closeDrafts[ch]?.entries ?? [];
    const submissions = store.closeSubmissions
      .filter((s) => s.chapterNumber === ch)
      .sort((a, b) => b.version - a.version);

    let previewStatements: PeriodFinancialStatements | null = null;
    if (draftEntries.length > 0) {
      try {
        previewStatements = buildPeriodStatements({
          periodId: chapter.periodId,
          periodLabel: chapter.periodLabel,
          openingBalances,
          entries: draftEntries,
        });
      } catch {
        previewStatements = null;
      }
    }

    return {
      chapter,
      openingBalances,
      draftEntries,
      submissions,
      previewStatements,
    };
  },

  async saveCloseDraft(
    ch: number,
    entries: JournalEntry[],
  ): Promise<{ previewStatements: PeriodFinancialStatements | null; validationError: string | null }> {
    const store = loadStore();
    const chapter = MONTHLY_CLOSE_CHAPTERS.find((c) => c.chapterNumber === ch);
    if (!chapter) throw new Error(`Unknown close chapter ${ch}`);

    store.closeDrafts[ch] = { entries, updatedAt: new Date().toISOString() };
    store.resumeState = {
      hasStarted: true,
      section: 'close',
      label: `Close the Books · Month ${ch}`,
      stateJson: { chapterNumber: ch },
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);

    const openingBalances = resolveOpeningBalances(store, ch);
    try {
      const previewStatements = buildPeriodStatements({
        periodId: chapter.periodId,
        periodLabel: chapter.periodLabel,
        openingBalances,
        entries,
      });
      return { previewStatements, validationError: null };
    } catch (err) {
      return {
        previewStatements: null,
        validationError: err instanceof Error ? err.message : String(err),
      };
    }
  },

  async submitClose(ch: number, entries: JournalEntry[], usedHint = false) {
    const store = loadStore();
    const chapter = MONTHLY_CLOSE_CHAPTERS.find((c) => c.chapterNumber === ch);
    if (!chapter) throw new Error(`Unknown close chapter ${ch}`);

    const openingBalances = resolveOpeningBalances(store, ch);
    const report = evaluateMonthlyClose({
      chapter,
      openingBalances,
      userEntries: entries,
    });

    const prevSubs = store.closeSubmissions
      .filter((s) => s.chapterNumber === ch)
      .sort((a, b) => b.version - a.version);
    const version = prevSubs.length > 0 ? prevSubs[0].version + 1 : 1;

    const submission: CloseSubmissionClient = {
      submissionId: `local-${ch}-v${version}-${Date.now()}`,
      chapterNumber: ch,
      version,
      isPerfect: report.isPerfect,
      openingBalances,
      entries,
      statements: report.userStatements,
      issues: report.issues,
      createdAt: new Date().toISOString(),
    };
    store.closeSubmissions.unshift(submission);
    store.closeDrafts[ch] = { entries, updatedAt: new Date().toISOString() };

    store.attempts.unshift({
      id: store.nextId++,
      source: 'close',
      topic: ch === 1 ? 'foundations' : ch === 2 ? 'assets_wc' : 'liabilities_equity',
      itemKey: `close_chapter_${ch}`,
      scoreFraction: report.isPerfect ? 1 : Math.max(0, 1 - report.issues.length / chapter.documents.length),
      usedHint,
      isRetry: prevSubs.length > 0,
      detail: {},
      createdAt: new Date().toISOString(),
    });

    if (report.isPerfect) {
      const msKey = `close_chapter_${ch}`;
      if (!store.milestones.includes(msKey)) store.milestones.push(msKey);
    } else {
      for (const issue of report.issues) {
        store.mistakes.unshift({
          id: store.nextId++,
          source: `Month ${ch} Close`,
          topic: ch === 1 ? 'assets_wc' : 'liabilities_equity',
          patternTag: issue.errorPatternTag,
          title: issue.headline,
          originalFacts: `${issue.documentTitle}: ${issue.statementSymptom}`,
          userAnswer: 'Submitted close with unbalanced or misclassified entry',
          correctTreatment: issue.explanation,
          replayedSolved: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    saveStore(store);

    const submissions = store.closeSubmissions
      .filter((s) => s.chapterNumber === ch)
      .sort((a, b) => b.version - a.version);
    const versionDiff =
      submissions.length >= 2
        ? compareStatementVersions(submissions[1].statements, submissions[0].statements)
        : null;

    return {
      submission,
      report,
      submissions,
      versionDiff,
      progress: computeProgress(store),
    };
  },

  async exportBackup(): Promise<unknown> {
    const store = loadStore();
    return {
      schemaVersion: 1,
      app: 'ledger-studio',
      exportedAt: new Date().toISOString(),
      resumeState: store.resumeState,
      checkpoints: Object.values(store.checkpoints),
      milestones: store.milestones.map((key) => ({ key, unlockedAt: new Date().toISOString() })),
      closeDrafts: Object.entries(store.closeDrafts).map(([ch, d]) => ({
        chapterNumber: Number(ch),
        entries: d.entries,
        updatedAt: d.updatedAt,
      })),
      closeSubmissions: store.closeSubmissions,
      attempts: store.attempts,
      mistakes: store.mistakes,
    };
  },

  async importBackup(bundle: unknown): Promise<{
    ok: boolean;
    importedSubmissions: number;
    importedMistakes: number;
    importedMilestones: number;
  }> {
    if (!bundle || typeof bundle !== 'object') {
      throw new Error('Backup payload must be a JSON object.');
    }
    const b = bundle as Record<string, unknown>;
    if (b.schemaVersion !== 1 || b.app !== 'ledger-studio') {
      throw new Error('Unsupported backup format: expected schemaVersion 1 and app "ledger-studio".');
    }

    const store = defaultStore();
    if (b.resumeState && typeof b.resumeState === 'object') {
      store.resumeState = { ...store.resumeState, ...(b.resumeState as Partial<ResumeState>) };
    }
    if (Array.isArray(b.checkpoints)) {
      for (const c of b.checkpoints as CheckpointRow[]) {
        if (c?.key) store.checkpoints[c.key] = c;
      }
    }
    if (Array.isArray(b.milestones)) {
      for (const m of b.milestones as Array<{ key?: string } | string>) {
        const k = typeof m === 'string' ? m : m?.key;
        if (k && !store.milestones.includes(k)) store.milestones.push(k);
      }
    }
    if (Array.isArray(b.closeDrafts)) {
      for (const d of b.closeDrafts as Array<{ chapterNumber: number; entries: JournalEntry[]; updatedAt?: string }>) {
        if (typeof d?.chapterNumber === 'number') {
          store.closeDrafts[d.chapterNumber] = {
            entries: Array.isArray(d.entries) ? d.entries : [],
            updatedAt: d.updatedAt ?? new Date().toISOString(),
          };
        }
      }
    }
    if (Array.isArray(b.closeSubmissions)) {
      store.closeSubmissions = b.closeSubmissions as CloseSubmissionClient[];
    }
    if (Array.isArray(b.attempts)) {
      store.attempts = b.attempts as LocalAttempt[];
    }
    if (Array.isArray(b.mistakes)) {
      store.mistakes = b.mistakes as MistakeRow[];
    }
    const maxId = Math.max(
      0,
      ...store.mistakes.map((m) => m.id || 0),
      ...store.attempts.map((a) => a.id || 0),
    );
    store.nextId = maxId + 1;

    saveStore(store);
    return {
      ok: true,
      importedSubmissions: store.closeSubmissions.length,
      importedMistakes: store.mistakes.length,
      importedMilestones: store.milestones.length,
    };
  },
};
