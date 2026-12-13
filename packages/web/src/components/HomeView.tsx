import React from 'react';
import {
  AccountingDrillType,
  COURSE_MODULES,
  CourseTopicId,
  DEMONSTRATED_MILESTONES,
  getAllCourseLessons,
} from '@ledger-studio/accounting-engine';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  PlayCircle,
  Target,
  Zap,
} from 'lucide-react';
import { CheckpointRow, ProgressSummary, ResumeState } from '../api';

interface HomeViewProps {
  resumeState: ResumeState;
  progress: ProgressSummary;
  checkpoints: CheckpointRow[];
  onStartFirstSale: () => void;
  onResume: () => void;
  onOpenLesson: (lessonId?: string) => void;
  onPracticeTopic: (topic: CourseTopicId, drill: AccountingDrillType) => void;
  onPracticeMistake: (drill: AccountingDrillType, patternTag?: string) => void;
  onOpenClose: (chapterNumber: number) => void;
  onOpenCase: (caseId: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  resumeState,
  progress,
  checkpoints,
  onStartFirstSale,
  onResume,
  onOpenLesson,
  onPracticeTopic,
  onPracticeMistake,
  onOpenClose,
  onOpenCase,
}) => {
  const unlockedSet = new Set(progress.unlockedMilestones);
  const completedLessons = new Set(
    checkpoints
      .filter((c) => c.key.startsWith('lesson:') && c.status === 'completed')
      .map((c) => c.key.slice('lesson:'.length)),
  );
  const allLessons = getAllCourseLessons();
  const nextUnreadLesson = allLessons.find((l) => !completedLessons.has(l.id)) ?? allLessons[0];
  const isReturning = resumeState.hasStarted && resumeState.section !== 'home';

  return (
    <div className="stack-lg" style={{ maxWidth: 1140, margin: '0 auto' }}>
      {/* Editorial Desk Masthead Card */}
      <section
        className="panel stack-md"
        style={{ borderTop: '3px solid var(--border-ink)' }}
      >
        <div className="row-between" style={{ alignItems: 'flex-start', gap: 24 }}>
          <div className="stack-sm" style={{ flex: '1 1 460px' }}>
            <span className="badge badge-blue" style={{ width: 'fit-content' }}>
              U.S. GAAP · Crash Course Study & Practice Workbook
            </span>
            <h1 style={{ fontSize: 32, lineHeight: 1.15 }}>
              Study every concept on the train. Prove it across all three statements.
            </h1>
            <p style={{ margin: 0, fontSize: 15, color: 'var(--text-secondary)', maxWidth: '60ch' }}>
              {progress.progressMessage}
            </p>
          </div>

          {/* Crisp Ledger Box — Northstar Refurb Opening Balances */}
          <div className="statement-card" style={{ minWidth: 250, flex: '0 1 280px' }}>
            <div className="statement-header" style={{ padding: '7px 12px' }}>
              <strong style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Northstar Refurb · Jan 1
              </strong>
            </div>
            <table className="stmt-table">
              <tbody>
                <tr>
                  <td>Cash</td>
                  <td className="num">$1,000</td>
                </tr>
                <tr>
                  <td>Inventory (1 Laptop)</td>
                  <td className="num">$600</td>
                </tr>
                <tr className="stmt-row-total">
                  <td>Owner’s Equity</td>
                  <td className="num">$1,600</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* First-time user: clear First Sale + Study Guide entry; Returning user: 3 crisp desk actions */}
        {!isReturning ? (
          <div className="row-wrap" style={{ marginTop: 4, gap: 10 }}>
            <button
              type="button"
              className="btn btn-primary btn-lg touch-target"
              onClick={onStartFirstSale}
              data-testid="home-first-sale-btn"
            >
              Work through my first sale
              <ArrowRight size={18} />
            </button>
            <button
              type="button"
              className="btn btn-lg touch-target"
              onClick={() => onOpenLesson(allLessons[0].id)}
              data-testid="home-open-course-btn"
            >
              <BookOpen size={17} /> Start Module 1 Study Guide
            </button>
          </div>
        ) : (
          <div className="grid-3" style={{ marginTop: 4 }}>
            <div className="panel-subtle stack-sm">
              <span className="badge badge-blue" style={{ width: 'fit-content' }}>1. Resume</span>
              <strong style={{ fontSize: 14.5 }}>{resumeState.label}</strong>
              <button
                type="button"
                className="btn btn-primary touch-target"
                onClick={onResume}
                data-testid="home-resume-btn"
              >
                <PlayCircle size={15} /> Resume Current Case
              </button>
            </div>

            <div className="panel-subtle stack-sm">
              <span className="badge badge-gold" style={{ width: 'fit-content' }}>2. Subway Study</span>
              <strong style={{ fontSize: 14.5 }}>{nextUnreadLesson.title}</strong>
              <button
                type="button"
                className="btn touch-target"
                onClick={() => onOpenLesson(nextUnreadLesson.id)}
                data-testid="home-topic-btn"
              >
                <BookOpen size={15} /> Read & Check ({nextUnreadLesson.readMinutes} min)
              </button>
            </div>

            <div className="panel-subtle stack-sm">
              <span className="badge badge-coral" style={{ width: 'fit-content' }}>3. 5-Min Focus</span>
              <strong style={{ fontSize: 14.5 }}>
                {progress.topRecommendedPattern
                  ? progress.topRecommendedPattern.title
                  : 'Revisit First Sale or Drill'}
              </strong>
              <button
                type="button"
                className="btn btn-emerald touch-target"
                onClick={() =>
                  progress.topRecommendedPattern
                    ? onPracticeMistake(
                        progress.topRecommendedPattern.recommendedDrill,
                        progress.topRecommendedPattern.tag,
                      )
                    : onStartFirstSale()
                }
                data-testid="home-mistake-drill-btn"
              >
                <Target size={15} />
                {progress.topRecommendedPattern ? 'Drill This Mistake' : 'Work Through First Sale'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Complete 7-Module Crash Course Syllabus (Learn + Practice Side-by-Side) */}
      <section className="panel stack-md">
        <div className="row-between">
          <div>
            <h2 style={{ fontSize: 22 }}>Accounting Crash Course · 7-Module Syllabus</h2>
            <div style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
              Every module pairs deep subway reading notes & inline checks with hands-on drills, monthly closes, and analyst cases.
            </div>
          </div>
          <span className="badge badge-emerald mono">
            {completedLessons.size} / {allLessons.length} Lessons · {progress.unlockedMilestones.length}/
            {DEMONSTRATED_MILESTONES.length} Milestones
          </span>
        </div>

        <div className="stack-sm">
          {COURSE_MODULES.map((mod) => {
            const modDone = mod.lessons.filter((l) => completedLessons.has(l.id)).length;
            return (
              <div
                key={mod.id}
                className="panel-subtle row-between"
                style={{ alignItems: 'flex-start', gap: 16 }}
              >
                <div className="stack-sm" style={{ flex: '1 1 420px', gap: 4 }}>
                  <div className="row-wrap" style={{ gap: 8 }}>
                    <span className="badge badge-blue mono">Module {mod.number}</span>
                    <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Manual {mod.manualPages}
                    </span>
                    <span className="mono" style={{ fontSize: 12, color: 'var(--accent-emerald)' }}>
                      {modDone}/{mod.lessons.length} read
                    </span>
                  </div>
                  <strong style={{ fontSize: 16.5 }}>{mod.title}</strong>
                  <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>{mod.subtitle}</div>
                </div>

                <div className="row-wrap" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm touch-target"
                    onClick={() => onOpenLesson(mod.lessons[0].id)}
                    data-testid={`home-study-mod-${mod.number}`}
                  >
                    <BookOpen size={14} /> Study
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm touch-target"
                    onClick={() => onPracticeTopic(mod.topic, mod.recommendedDrill)}
                  >
                    <Zap size={14} /> Drill
                  </button>
                  {mod.recommendedCloseChapter && (
                    <button
                      type="button"
                      className="btn btn-sm touch-target"
                      onClick={() => onOpenClose(mod.recommendedCloseChapter!)}
                    >
                      M{mod.recommendedCloseChapter} Close
                    </button>
                  )}
                  {mod.recommendedCaseId && (
                    <button
                      type="button"
                      className="btn btn-sm touch-target"
                      onClick={() => onOpenCase(mod.recommendedCaseId!)}
                    >
                      Case
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Demonstrated Milestones */}
      <section className="panel stack-md">
        <div className="row-between">
          <h2 style={{ fontSize: 20 }}>Earned Milestones (Independent Mastery)</h2>
          <span className="mono" style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            {progress.unlockedMilestones.length} of {DEMONSTRATED_MILESTONES.length} unlocked
          </span>
        </div>
        <div className="grid-2">
          {DEMONSTRATED_MILESTONES.map((ms) => {
            const done = ms.requiredKeys.every((k) => unlockedSet.has(k));
            return (
              <div
                key={ms.id}
                className={`callout ${done ? 'callout-emerald' : ''}`}
                style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}
              >
                <CheckCircle2
                  size={17}
                  color={done ? 'var(--accent-emerald)' : 'var(--text-muted)'}
                  style={{ flexShrink: 0, marginTop: 3 }}
                />
                <div className="stack-sm" style={{ gap: 2 }}>
                  <strong style={{ fontSize: 14.5 }}>{ms.title}</strong>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{ms.requirementText}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {progress.mistakePatterns.length > 0 && (
        <div className="callout callout-coral row-between">
          <div className="row-wrap" style={{ gap: 10 }}>
            <AlertTriangle size={17} color="var(--accent-coral)" />
            <span style={{ fontSize: 14 }}>
              <strong>Recurring Mistake:</strong> {progress.mistakePatterns[0].summary}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() =>
              onPracticeMistake(
                progress.mistakePatterns[0].recommendedDrill,
                progress.mistakePatterns[0].tag,
              )
            }
          >
            Fix in 5 Minutes →
          </button>
        </div>
      )}
    </div>
  );
};
