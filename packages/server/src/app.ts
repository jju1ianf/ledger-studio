import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { Express, Request, Response } from 'express';
import {
  JournalEntry,
  MONTHLY_CLOSE_CHAPTERS,
  buildPeriodStatements,
  compareStatementVersions,
  evaluateMonthlyClose,
} from '@ledger-studio/accounting-engine';
import { LedgerDatabase, SCHEMA_VERSION } from './db.js';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
}

function param(req: Request, key: string): string {
  const v = req.params[key];
  return Array.isArray(v) ? v[0] : String(v ?? '');
}

export function createApp(db: LedgerDatabase, options?: { staticDir?: string }): Express {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, dbPath: db.dbPath, schemaVersion: SCHEMA_VERSION });
  });

  app.get('/api/bootstrap', (_req: Request, res: Response) => {
    res.json({
      resumeState: db.getResumeState(),
      checkpoints: db.listCheckpoints(),
      progress: db.getProgressSummary(),
      mistakes: db.listMistakes(),
      dbPath: db.dbPath,
    });
  });

  app.put('/api/resume', (req: Request, res: Response) => {
    res.json(db.updateResumeState(req.body ?? {}));
  });

  app.put('/api/checkpoints/:key', (req: Request, res: Response) => {
    const key = param(req, 'key');
    const { status, data, unlockMilestone } = req.body ?? {};
    db.saveCheckpoint(key, String(status ?? 'in_progress'), data ?? {});
    if (unlockMilestone) db.unlockMilestone(String(unlockMilestone));
    res.json({ ok: true, checkpoint: db.getCheckpoint(key), milestones: db.listMilestones() });
  });

  app.post('/api/attempts', (req: Request, res: Response) => {
    const body = req.body ?? {};
    if (!body.source || !body.topic || !body.itemKey || typeof body.scoreFraction !== 'number') {
      res.status(400).json({ error: 'Missing required fields: source, topic, itemKey, scoreFraction' });
      return;
    }
    const saved = db.recordAttempt({
      source: body.source,
      topic: body.topic,
      itemKey: String(body.itemKey),
      scoreFraction: body.scoreFraction,
      usedHint: Boolean(body.usedHint),
      isRetry: Boolean(body.isRetry),
      detail: body.detail ?? {},
    });
    if (body.unlockMilestone && saved.scoreFraction >= 1 && !saved.usedHint) {
      db.unlockMilestone(String(body.unlockMilestone));
    }
    res.status(201).json({ attempt: saved, progress: db.getProgressSummary() });
  });

  app.post('/api/mistakes', (req: Request, res: Response) => {
    const b = req.body ?? {};
    if (!b.patternTag || !b.title) {
      res.status(400).json({ error: 'Missing patternTag or title' });
      return;
    }
    const saved = db.recordMistake({
      source: String(b.source ?? 'practice'),
      topic: b.topic ?? 'foundations',
      patternTag: String(b.patternTag),
      title: String(b.title),
      originalFacts: String(b.originalFacts ?? ''),
      userAnswer: String(b.userAnswer ?? ''),
      correctTreatment: String(b.correctTreatment ?? ''),
    });
    res.status(201).json({ mistake: saved, progress: db.getProgressSummary() });
  });

  app.put('/api/mistakes/:id/resolve', (req: Request, res: Response) => {
    const id = Number(param(req, 'id'));
    db.markMistakeReplayedSolved(id);
    res.json({ ok: true, mistakes: db.listMistakes(), progress: db.getProgressSummary() });
  });

  // --- Monthly Close endpoints ---
  app.get('/api/close/:chapterNumber', (req: Request, res: Response) => {
    const chNum = Number(param(req, 'chapterNumber'));
    const chapter = MONTHLY_CLOSE_CHAPTERS.find((c) => c.chapterNumber === chNum);
    if (!chapter) {
      res.status(404).json({ error: `Chapter ${chNum} not found` });
      return;
    }
    const openingBalances = db.getOpeningBalancesForChapter(chNum);
    const draft = db.getCloseDraft(chNum);
    const submissions = db.listCloseSubmissions(chNum);
    let previewStatements = null;
    try {
      previewStatements = buildPeriodStatements({
        periodId: chapter.periodId,
        periodLabel: chapter.periodLabel,
        openingBalances,
        entries: draft?.entries ?? [],
      });
    } catch {
      previewStatements = null;
    }
    res.json({
      chapter,
      openingBalances,
      draftEntries: draft?.entries ?? [],
      submissions,
      previewStatements,
    });
  });

  app.put('/api/close/:chapterNumber/draft', (req: Request, res: Response) => {
    try {
      const chNum = Number(param(req, 'chapterNumber'));
      const chapter = MONTHLY_CLOSE_CHAPTERS.find((c) => c.chapterNumber === chNum);
      if (!chapter) {
        res.status(404).json({ error: `Chapter ${chNum} not found` });
        return;
      }
      const entries = (req.body?.entries ?? []) as JournalEntry[];
      const saved = db.saveCloseDraft(chNum, entries);
      const openingBalances = db.getOpeningBalancesForChapter(chNum);
      let previewStatements = null;
      let validationError: string | null = null;
      try {
        previewStatements = buildPeriodStatements({
          periodId: chapter.periodId,
          periodLabel: chapter.periodLabel,
          openingBalances,
          entries,
        });
      } catch (err) {
        validationError = (err as Error).message;
      }
      db.updateResumeState({
        hasStarted: true,
        section: 'close',
        label: `Month ${chNum} Close (${chapter.periodLabel})`,
        stateJson: { chapterNumber: chNum },
      });
      res.json({ draft: saved, previewStatements, validationError });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/close/:chapterNumber/submit', (req: Request, res: Response) => {
    try {
      const chNum = Number(param(req, 'chapterNumber'));
      const chapter = MONTHLY_CLOSE_CHAPTERS.find((c) => c.chapterNumber === chNum);
      if (!chapter) {
        res.status(404).json({ error: `Chapter ${chNum} not found` });
        return;
      }
      const entries = (req.body?.entries ?? []) as JournalEntry[];
      const openingBalances = db.getOpeningBalancesForChapter(chNum);
      const report = evaluateMonthlyClose({
        chapter,
        openingBalances,
        userEntries: entries,
      });

      db.saveCloseDraft(chNum, entries);
      const submission = db.saveCloseSubmission({
        submissionId: makeId('sub'),
        chapterNumber: chNum,
        isPerfect: report.isPerfect,
        openingBalances,
        entries,
        statements: report.userStatements,
        issues: report.issues,
      });

      db.recordAttempt({
        source: 'close',
        topic: chNum === 1 ? 'foundations' : chNum === 2 ? 'assets_wc' : 'liabilities_equity',
        itemKey: `close_chapter_${chNum}`,
        scoreFraction: report.isPerfect ? 1 : Math.max(0, 1 - report.issues.length / chapter.documents.length),
        usedHint: Boolean(req.body?.usedHint),
      });

      if (report.isPerfect) {
        db.unlockMilestone(`close_chapter_${chNum}`);
      } else {
        for (const issue of report.issues) {
          db.recordMistake({
            source: `Month ${chNum} Close`,
            topic: chNum === 1 ? 'assets_wc' : 'liabilities_equity',
            patternTag: issue.errorPatternTag,
            title: issue.headline,
            originalFacts: `${issue.documentTitle}: ${issue.statementSymptom}`,
            userAnswer: 'Submitted close with unbalanced or misclassified entry',
            correctTreatment: issue.explanation,
          });
        }
      }

      const submissions = db.listCloseSubmissions(chNum);
      const versionDiff =
        submissions.length >= 2
          ? compareStatementVersions(submissions[1].statements, submissions[0].statements)
          : null;

      res.status(201).json({
        submission,
        report,
        submissions,
        versionDiff,
        progress: db.getProgressSummary(),
      });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // --- Backup Export / Import ---
  app.get('/api/backup/export', (_req: Request, res: Response) => {
    res.setHeader('Content-Disposition', 'attachment; filename="ledger-studio-backup-v1.json"');
    res.json(db.exportAllData());
  });

  app.post('/api/backup/import', (req: Request, res: Response) => {
    try {
      const result = db.importAllData(req.body);
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  if (options?.staticDir && fs.existsSync(options.staticDir)) {
    app.use(express.static(options.staticDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found' });
        return;
      }
      res.sendFile(path.join(options.staticDir!, 'index.html'));
    });
  }

  return app;
}
