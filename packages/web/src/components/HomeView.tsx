import React from 'react';
import {
  AccountingDrillType,
  COURSE_TOPICS,
  CourseTopicId,
  DEMONSTRATED_MILESTONES,
} from '@ledger-studio/accounting-engine';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  PlayCircle,
  Target,
} from 'lucide-react';
import { ProgressSummary, ResumeState } from '../api';

interface HomeViewProps {
  resumeState: ResumeState;
  progress: ProgressSummary;
  onStartFirstSale: () => void;
  onResume: () => void;
  onPracticeTopic: (topic: CourseTopicId, drill: AccountingDrillType) => void;
  onPracticeMistake: (drill: AccountingDrillType, patternTag?: string) => void;
  onOpenClose: (chapterNumber: number) => void;
  onOpenCase: (caseId: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  resumeState,
  progress,
  onStartFirstSale,
  onResume,
  onPracticeTopic,
  onPracticeMistake,
  onOpenClose,
  onOpenCase,
}) => {
  const unlockedSet = new Set(progress.unlockedMilestones);
  const isReturning = resumeState.hasStarted && resumeState.section !== 'home';

  return (
    <div className="stack-lg" style={{ maxWidth: 1180, margin: '0 auto' }}>
      {/* Hero Card: First Sale Entry + Concrete Progress Message */}
      <div
        className="panel stack-md"
        style={{
          padding: '28px 30px',
          background:
            'radial-gradient(circle at top right, rgba(22, 62, 82, 0.42), transparent 58%), var(--bg-surface)',
        }}
      >
        <div className="row-between" style={{ alignItems: 'flex-start', gap: 24 }}>
          <div className="stack-sm" style={{ flex: '1 1 480px' }}>
            <span className="badge badge-gold" style={{ width: 'fit-content' }}>
              U.S. GAAP · Wall Street Prep Companion · Local-First
            </span>
            <h1 style={{ fontSize: 34, lineHeight: 1.15 }}>
              Follow every business event across all three financial statements.
            </h1>
            <p style={{ margin: 0, fontSize: 15, color: 'var(--text-secondary)' }}>
              {progress.progressMessage}
            </p>
          </div>

          <div className="panel-subtle stack-sm" style={{ minWidth: 250 }}>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Northstar Refurb Co. · Jan 1 Opening
            </div>
            <div className="row-between mono" style={{ fontSize: 13.5 }}>
              <span>Cash</span>
              <strong>$1,000</strong>
            </div>
            <div className="row-between mono" style={{ fontSize: 13.5 }}>
              <span>Inventory (1 Laptop)</span>
              <strong>$600</strong>
            </div>
            <div className="row-between mono" style={{ fontSize: 13.5, borderTop: '1px solid var(--border-subtle)', paddingTop: 5 }}>
              <span>Owner’s Equity</span>
              <strong style={{ color: 'var(--accent-gold)' }}>$1,600</strong>
            </div>
          </div>
        </div>

        {/* Brand-new user gets 1 unmistakable primary action; returning users get the 3 crisp actions */}
        {!isReturning ? (
          <div className="row-wrap" style={{ marginTop: 6 }}>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={onStartFirstSale}
              data-testid="home-first-sale-btn"
            >
              Work through my first sale
              <ArrowRight size={19} />
            </button>
          </div>
        ) : (
          <div className="grid-3" style={{ marginTop: 6 }}>
            <div className="panel-subtle stack-sm">
              <span className="badge badge-gold" style={{ width: 'fit-content' }}>1. Continue</span>
              <strong>{resumeState.label}</strong>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onResume}
                data-testid="home-resume-btn"
              >
                <PlayCircle size={15} /> Resume Current Case
              </button>
            </div>

            <div className="panel-subtle stack-sm">
              <span className="badge badge-blue" style={{ width: 'fit-content' }}>2. Today’s Topic</span>
              <strong>Jump into any WSP Accounting Topic</strong>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onPracticeTopic('foundations', 'statement_impact')}
                data-testid="home-topic-btn"
              >
                <BookOpen size={15} /> Practice Course Topic
              </button>
            </div>

            <div className="panel-subtle stack-sm">
              <span className="badge badge-coral" style={{ width: 'fit-content' }}>3. 5-Min Mistake Drill</span>
              <strong>
                {progress.topRecommendedPattern
                  ? progress.topRecommendedPattern.title
                  : 'Revisit First Sale or Run 5-Min Drill'}
              </strong>
              <button
                type="button"
                className="btn btn-emerald btn-sm"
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
                {progress.topRecommendedPattern ? 'Drill This Mistake (5 min)' : 'Work Through My First Sale'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Course Map (All 6 U.S. GAAP Topics — open practice anytime) */}
      <div className="panel stack-md">
        <div className="row-between">
          <div>
            <h2 style={{ fontSize: 22 }}>Course Map · 6 Core U.S. GAAP Topics</h2>
            <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
              Jump straight to the topic you’re studying in the Wall Street Prep Accounting Crash Course — no locked gates.
            </div>
          </div>
          <span className="badge badge-emerald mono">
            {progress.unlockedMilestones.length} / {DEMONSTRATED_MILESTONES.length} Milestones Earned
          </span>
        </div>

        <div className="grid-3">
          {COURSE_TOPICS.map((t) => (
            <div key={t.id} className="panel-subtle stack-sm">
              <div className="row-between">
                <span className="badge badge-blue mono">Topic {t.order}</span>
              </div>
              <strong style={{ fontSize: 16 }}>{t.title}</strong>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{t.subtitle}</div>
              <div className="row-wrap" style={{ gap: 6, marginTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => onPracticeTopic(t.id, t.recommendedDrill)}
                >
                  5-Min Drill
                </button>
                {t.recommendedCloseChapter && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onOpenClose(t.recommendedCloseChapter!)}
                  >
                    Month {t.recommendedCloseChapter} Close
                  </button>
                )}
                {t.recommendedCaseId && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onOpenCase(t.recommendedCaseId!)}
                  >
                    Analyst Case
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Demonstrated Milestones */}
      <div className="panel stack-md">
        <div className="row-wrap">
          <Compass size={19} color="var(--accent-gold)" />
          <h2 style={{ fontSize: 20 }}>Earned Milestones (Independent Demonstration)</h2>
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
                  size={18}
                  color={done ? 'var(--accent-emerald)' : 'var(--text-muted)'}
                  style={{ flexShrink: 0, marginTop: 2 }}
                />
                <div className="stack-sm" style={{ gap: 2 }}>
                  <strong style={{ fontSize: 14.5 }}>{ms.title}</strong>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{ms.requirementText}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {progress.mistakePatterns.length > 0 && (
        <div className="callout callout-coral row-between">
          <div className="row-wrap" style={{ gap: 10 }}>
            <AlertTriangle size={18} color="var(--accent-coral)" />
            <span style={{ fontSize: 14 }}>
              <strong>Top Recurring Mistake:</strong> {progress.mistakePatterns[0].summary}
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
