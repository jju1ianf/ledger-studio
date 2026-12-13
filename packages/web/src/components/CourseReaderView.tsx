import React, { useEffect, useMemo, useState } from 'react';
import {
  AccountingDrillType,
  COURSE_MODULES,
  CourseLesson,
  CourseModule,
  CourseTopicId,
  getAllCourseLessons,
} from '@ledger-studio/accounting-engine';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  List,
  Zap,
} from 'lucide-react';
import { api, CheckpointRow } from '../api';

interface CourseReaderViewProps {
  initialLessonId?: string;
  checkpoints: CheckpointRow[];
  onRefresh: () => void;
  onStartFirstSale: () => void;
  onLaunchDrill: (topic: CourseTopicId, drill: AccountingDrillType) => void;
  onOpenClose: (chapterNumber: number) => void;
  onOpenCase: (caseId: string) => void;
}

export const CourseReaderView: React.FC<CourseReaderViewProps> = ({
  initialLessonId,
  checkpoints,
  onRefresh,
  onStartFirstSale,
  onLaunchDrill,
  onOpenClose,
  onOpenCase,
}) => {
  const allLessons = useMemo(() => getAllCourseLessons(), []);
  const [activeLessonId, setActiveLessonId] = useState<string>(
    initialLessonId && allLessons.some((l) => l.id === initialLessonId)
      ? initialLessonId
      : allLessons[0].id,
  );
  const [tocOpenMobile, setTocOpenMobile] = useState(false);
  const [pickedOption, setPickedOption] = useState<string | null>(null);

  useEffect(() => {
    if (initialLessonId && allLessons.some((l) => l.id === initialLessonId)) {
      setActiveLessonId(initialLessonId);
    }
  }, [initialLessonId, allLessons]);

  const completedSet = useMemo(() => {
    const set = new Set<string>();
    for (const cp of checkpoints) {
      if (cp.key.startsWith('lesson:') && cp.status === 'completed') {
        set.add(cp.key.slice('lesson:'.length));
      }
    }
    return set;
  }, [checkpoints]);

  const activeIdx = Math.max(
    0,
    allLessons.findIndex((l) => l.id === activeLessonId),
  );
  const lesson: CourseLesson = allLessons[activeIdx] ?? allLessons[0];
  const activeModule: CourseModule =
    COURSE_MODULES.find((m) => m.id === lesson.moduleId) ?? COURSE_MODULES[0];

  const prevLesson = activeIdx > 0 ? allLessons[activeIdx - 1] : null;
  const nextLesson = activeIdx < allLessons.length - 1 ? allLessons[activeIdx + 1] : null;

  useEffect(() => {
    setPickedOption(null);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    api
      .updateResume({
        hasStarted: true,
        section: 'learn' as never,
        label: `Module ${activeModule.number} · ${lesson.title}`,
        stateJson: { lessonId: lesson.id },
      })
      .catch(() => {});
  }, [lesson.id, lesson.title, activeModule.number]);

  async function handleQuickCheck(optId: string) {
    if (pickedOption !== null) return;
    setPickedOption(optId);
    const isCorrect = optId === lesson.quickCheck.correctOptionId;

    await api.recordAttempt({
      source: 'guided',
      topic: activeModule.topic,
      itemKey: `lesson_check:${lesson.id}`,
      scoreFraction: isCorrect ? 1 : 0,
      usedHint: false,
    });

    if (isCorrect) {
      await api.saveCheckpoint(`lesson:${lesson.id}`, {
        status: 'completed',
        data: { completedAt: new Date().toISOString() },
      });
    } else {
      const pickedLabel =
        lesson.quickCheck.options.find((o) => o.id === optId)?.label ?? optId;
      await api.recordMistake({
        source: `Module ${activeModule.number} · ${lesson.title}`,
        topic: activeModule.topic,
        patternTag: lesson.quickCheck.mistakePatternTag,
        title: lesson.title,
        originalFacts: lesson.quickCheck.prompt,
        userAnswer: pickedLabel,
        correctTreatment: lesson.quickCheck.explanation,
      });
    }
    onRefresh();
  }

  const totalCompleted = allLessons.filter((l) => completedSet.has(l.id)).length;
  const progressPct = Math.round((totalCompleted / allLessons.length) * 100);

  return (
    <div className="stack-md" data-testid="course-reader-view">
      {/* Compact Subway Progress Header */}
      <div className="panel-subtle stack-sm">
        <div className="row-between">
          <div className="row-wrap" style={{ gap: 8 }}>
            <span className="badge badge-blue">Crash Course Study Guide</span>
            <span className="mono" style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              {totalCompleted} / {allLessons.length} chapters checked ({progressPct}%)
            </span>
          </div>
          <div className="row-wrap" style={{ gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onStartFirstSale}
              data-testid="reader-first-sale-btn"
            >
              Interactive First Sale
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setTocOpenMobile((v) => !v)}
              data-testid="reader-toc-toggle"
            >
              <List size={14} /> {tocOpenMobile ? 'Hide Syllabus' : 'All 7 Modules'}
            </button>
          </div>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      <div className="reader-layout">
        {/* Left Syllabus Rail (Always visible on desktop; collapsible on iPhone) */}
        <aside
          className={`panel stack-sm ${tocOpenMobile ? '' : 'hide-mobile'}`}
          style={{ padding: 0, overflow: 'hidden' }}
          data-testid="course-syllabus-rail"
        >
          <div
            style={{
              padding: '12px 14px',
              background: 'var(--bg-elevated)',
              borderBottom: '1px solid var(--border-strong)',
            }}
          >
            <strong style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Syllabus · 7 Modules (pp. 1–315)
            </strong>
          </div>

          <div style={{ maxHeight: '72vh', overflowY: 'auto' }}>
            {COURSE_MODULES.map((mod) => (
              <div key={mod.id}>
                <div
                  style={{
                    padding: '9px 12px 5px',
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: 'var(--text-muted)',
                    background: 'var(--bg-band)',
                    borderBottom: '1px solid var(--border-subtle)',
                  }}
                >
                  {mod.number}. {mod.title} ({mod.manualPages})
                </div>
                {mod.lessons.map((l) => {
                  const isActive = l.id === lesson.id;
                  const isDone = completedSet.has(l.id);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      className={`module-nav-btn ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        setActiveLessonId(l.id);
                        setTocOpenMobile(false);
                      }}
                      data-testid={`syllabus-lesson-${l.id}`}
                    >
                      <div className="row-between" style={{ width: '100%', gap: 6 }}>
                        <span style={{ fontSize: 13.5, fontWeight: isActive ? 600 : 500 }}>
                          {l.title}
                        </span>
                        {isDone && (
                          <CheckCircle2 size={14} color="var(--accent-emerald)" style={{ flexShrink: 0 }} />
                        )}
                      </div>
                      <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {l.manualPages} · {l.readMinutes} min
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </aside>

        {/* Main Editorial Lesson Sheet */}
        <article className="panel stack-lg" data-testid="active-lesson-article">
          {/* Chapter Masthead */}
          <header
            className="stack-sm"
            style={{ paddingBottom: 16, borderBottom: '1.5px solid var(--border-ink)' }}
          >
            <div className="row-between">
              <span className="badge badge-blue">
                Module {activeModule.number} · {activeModule.title}
              </span>
              <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                <Clock size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                {lesson.readMinutes} min read · Manual {lesson.manualPages}
              </span>
            </div>
            <h1 style={{ fontSize: 28, lineHeight: 1.18 }}>{lesson.title}</h1>
            <p style={{ margin: 0, fontSize: 15.5, color: 'var(--text-secondary)' }}>
              {lesson.summary}
            </p>
          </header>

          {/* Key Takeaways Box */}
          <div className="callout callout-blue stack-sm">
            <strong style={{ fontSize: 12.5, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Key Takeaways Before You Read
            </strong>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14.5 }}>
              {lesson.keyTakeaways.map((k) => (
                <li key={k} style={{ marginBottom: 4 }}>
                  {k}
                </li>
              ))}
            </ul>
          </div>

          {/* Structured Editorial Sections */}
          <div className="stack-lg reader-prose">
            {lesson.sections.map((sec) => (
              <section key={sec.heading} className="stack-sm">
                <h2 style={{ fontSize: 20 }}>{sec.heading}</h2>
                <p style={{ margin: 0 }}>{sec.body}</p>
                {sec.formula && <div className="formula-strip">{sec.formula}</div>}
              </section>
            ))}
          </div>

          {/* Worked Comparison / Schedule Table */}
          {lesson.workedTable && (
            <div className="statement-card">
              <div className="statement-header">
                <strong style={{ fontSize: 13.5 }}>{lesson.workedTable.caption}</strong>
                <span className="badge">Worked Reference</span>
              </div>
              <table className="stmt-table">
                <thead>
                  <tr>
                    {lesson.workedTable.headers.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lesson.workedTable.rows.map((row, idx) => (
                    <tr key={idx}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          style={{ fontWeight: cIdx === 0 ? 600 : 400 }}
                          className={cell.startsWith('$') || cell.includes('%') ? 'mono' : ''}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* On the Desk Analyst Note */}
          <div className="callout callout-gold" style={{ fontSize: 14.5 }}>
            {lesson.deskNote}
          </div>

          {/* Inline Subway Quick Check (Learn + Active Recall Interleaved!) */}
          <div
            className="panel-subtle stack-md"
            style={{ borderTop: '2px solid var(--accent-navy)' }}
            data-testid="lesson-quick-check"
          >
            <div className="row-between">
              <strong style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--accent-navy)' }}>
                Check Your Understanding
              </strong>
              {completedSet.has(lesson.id) && (
                <span className="badge badge-emerald">
                  <CheckCircle2 size={12} /> Chapter Mastered
                </span>
              )}
            </div>

            <p style={{ margin: 0, fontSize: 15.5, fontWeight: 600 }}>{lesson.quickCheck.prompt}</p>

            <div className="stack-sm">
              {lesson.quickCheck.options.map((opt) => {
                const isPicked = pickedOption === opt.id;
                const isRight = opt.id === lesson.quickCheck.correctOptionId;
                let cls = 'btn touch-target';
                if (pickedOption) {
                  if (isRight) cls = 'btn btn-answer-correct touch-target';
                  else if (isPicked) cls = 'btn btn-danger touch-target';
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={cls}
                    style={{ justifyContent: 'flex-start', textAlign: 'left', padding: '10px 14px' }}
                    onClick={() => handleQuickCheck(opt.id)}
                    data-testid={`lesson-check-opt-${opt.id}`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {pickedOption && (
              <div
                className={`callout ${
                  pickedOption === lesson.quickCheck.correctOptionId ? 'callout-emerald' : 'callout-coral'
                }`}
                style={{ fontSize: 14 }}
                data-testid="lesson-check-feedback"
              >
                <strong>
                  {pickedOption === lesson.quickCheck.correctOptionId
                    ? 'Exact — chapter checked off!'
                    : 'Logged to Mistake Notebook — review the rule:'}
                </strong>{' '}
                {lesson.quickCheck.explanation}
              </div>
            )}
          </div>

          {/* Direct Bridge From Study -> Hands-On Practice */}
          <div
            className="stack-sm"
            style={{ paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}
          >
            <span style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', fontWeight: 600 }}>
              Apply Module {activeModule.number} Right Now
            </span>
            <div className="row-wrap" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary touch-target"
                onClick={() => onLaunchDrill(activeModule.topic, activeModule.recommendedDrill)}
                data-testid="lesson-to-drill-btn"
              >
                <Zap size={15} /> Practice {activeModule.title.split(':')[0]} (5-Min Drill)
              </button>
              {activeModule.recommendedCloseChapter && (
                <button
                  type="button"
                  className="btn touch-target"
                  onClick={() => onOpenClose(activeModule.recommendedCloseChapter!)}
                >
                  <FileSpreadsheet size={15} /> Month {activeModule.recommendedCloseChapter} Close
                </button>
              )}
              {activeModule.recommendedCaseId && (
                <button
                  type="button"
                  className="btn touch-target"
                  onClick={() => onOpenCase(activeModule.recommendedCaseId!)}
                >
                  <Briefcase size={15} /> Analyst Case
                </button>
              )}
            </div>
          </div>

          {/* Prev / Next Chapter Navigation */}
          <div className="row-between" style={{ paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}>
            <button
              type="button"
              className="btn touch-target"
              disabled={!prevLesson}
              onClick={() => prevLesson && setActiveLessonId(prevLesson.id)}
            >
              <ArrowLeft size={15} /> {prevLesson ? prevLesson.title : 'Start of Course'}
            </button>
            <button
              type="button"
              className="btn btn-primary touch-target"
              disabled={!nextLesson}
              onClick={() => nextLesson && setActiveLessonId(nextLesson.id)}
              data-testid="lesson-next-chapter-btn"
            >
              {nextLesson ? `Next: ${nextLesson.title}` : 'All 14 Chapters Complete'}{' '}
              <ArrowRight size={15} />
            </button>
          </div>
        </article>
      </div>
    </div>
  );
};
