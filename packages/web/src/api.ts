import type {
  AccountBalances,
  AccountingMistakePattern,
  CloseDiagnosticIssue,
  CloseEvaluationReport,
  CourseTopicId,
  JournalEntry,
  MonthlyCloseChapter,
  PeriodFinancialStatements,
  StatementDiffItem,
} from '@ledger-studio/accounting-engine';
import { localBackend } from './localBackend';

export interface ResumeState {
  hasStarted: boolean;
  section: 'home' | 'learn' | 'first_sale' | 'guided' | 'close' | 'drills' | 'cases' | 'review';
  label: string;
  stateJson: Record<string, unknown>;
  updatedAt: string;
}

export interface ProgressSummary {
  unlockedMilestones: string[];
  independentAttempts: number;
  independentAvgScorePct: number;
  hintedAttempts: number;
  retryAttempts: number;
  mistakePatterns: AccountingMistakePattern[];
  progressMessage: string;
  topRecommendedPattern: AccountingMistakePattern | null;
}

export interface MistakeRow {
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

export interface CheckpointRow {
  key: string;
  status: string;
  data: Record<string, unknown>;
  updatedAt: string;
}

export interface BootstrapResponse {
  resumeState: ResumeState;
  checkpoints: CheckpointRow[];
  progress: ProgressSummary;
  mistakes: MistakeRow[];
  dbPath: string;
}

export interface CloseSubmissionClient {
  submissionId: string;
  chapterNumber: number;
  version: number;
  isPerfect: boolean;
  openingBalances: AccountBalances;
  entries: JournalEntry[];
  statements: PeriodFinancialStatements;
  issues: CloseDiagnosticIssue[];
  createdAt: string;
}

export interface CloseChapterResponse {
  chapter: MonthlyCloseChapter;
  openingBalances: AccountBalances;
  draftEntries: JournalEntry[];
  submissions: CloseSubmissionClient[];
  previewStatements: PeriodFinancialStatements | null;
}

export const IS_STATIC_MODE: boolean =
  import.meta.env.VITE_STATIC_MODE === 'true' ||
  (typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1');

async function req<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: options?.body ? { 'Content-Type': 'application/json' } : undefined,
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data as T;
}

export const api = {
  bootstrap: () =>
    IS_STATIC_MODE ? localBackend.bootstrap() : req<BootstrapResponse>('/api/bootstrap'),
  updateResume: (patch: Partial<ResumeState>) =>
    IS_STATIC_MODE
      ? localBackend.updateResume(patch)
      : req<ResumeState>('/api/resume', { method: 'PUT', body: JSON.stringify(patch) }),
  saveCheckpoint: (
    key: string,
    body: { status: string; data?: Record<string, unknown>; unlockMilestone?: string },
  ) =>
    IS_STATIC_MODE
      ? localBackend.saveCheckpoint(key, body)
      : req<{ ok: boolean; milestones: string[] }>(`/api/checkpoints/${encodeURIComponent(key)}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        }),
  recordAttempt: (body: {
    source: 'first_sale' | 'guided' | 'close' | 'drill' | 'case';
    topic: CourseTopicId;
    itemKey: string;
    scoreFraction: number;
    usedHint: boolean;
    isRetry?: boolean;
    unlockMilestone?: string;
    detail?: Record<string, unknown>;
  }) =>
    IS_STATIC_MODE
      ? localBackend.recordAttempt(body)
      : req<{ progress: ProgressSummary }>('/api/attempts', { method: 'POST', body: JSON.stringify(body) }),
  recordMistake: (body: {
    source: string;
    topic: CourseTopicId;
    patternTag: string;
    title: string;
    originalFacts: string;
    userAnswer: string;
    correctTreatment: string;
  }) =>
    IS_STATIC_MODE
      ? localBackend.recordMistake(body)
      : req<{ mistake: MistakeRow; progress: ProgressSummary }>('/api/mistakes', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
  resolveMistake: (id: number) =>
    IS_STATIC_MODE
      ? localBackend.resolveMistake(id)
      : req<{ ok: boolean; mistakes: MistakeRow[]; progress: ProgressSummary }>(`/api/mistakes/${id}/resolve`, {
          method: 'PUT',
        }),

  getCloseChapter: (ch: number) =>
    IS_STATIC_MODE
      ? localBackend.getCloseChapter(ch)
      : req<CloseChapterResponse>(`/api/close/${ch}`),
  saveCloseDraft: (ch: number, entries: JournalEntry[]) =>
    IS_STATIC_MODE
      ? localBackend.saveCloseDraft(ch, entries)
      : req<{ previewStatements: PeriodFinancialStatements | null; validationError: string | null }>(
          `/api/close/${ch}/draft`,
          { method: 'PUT', body: JSON.stringify({ entries }) },
        ),
  submitClose: (ch: number, entries: JournalEntry[], usedHint = false) =>
    IS_STATIC_MODE
      ? localBackend.submitClose(ch, entries, usedHint)
      : req<{
          submission: CloseSubmissionClient;
          report: CloseEvaluationReport;
          submissions: CloseSubmissionClient[];
          versionDiff: StatementDiffItem[] | null;
          progress: ProgressSummary;
        }>(`/api/close/${ch}/submit`, { method: 'POST', body: JSON.stringify({ entries, usedHint }) }),

  exportBackup: () =>
    IS_STATIC_MODE ? localBackend.exportBackup() : req<unknown>('/api/backup/export'),
  importBackup: (bundle: unknown) =>
    IS_STATIC_MODE
      ? localBackend.importBackup(bundle)
      : req<{ ok: boolean; importedSubmissions: number; importedMistakes: number; importedMilestones: number }>(
          '/api/backup/import',
          { method: 'POST', body: JSON.stringify(bundle) },
        ),
};
