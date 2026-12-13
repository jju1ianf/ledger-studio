import React, { useCallback, useEffect, useState } from 'react';
import type { AccountingDrillType, CourseTopicId } from '@ledger-studio/accounting-engine';
import {
  BookOpen,
  Briefcase,
  ClipboardCheck,
  FileSpreadsheet,
  Home,
  Sparkles,
  Zap,
} from 'lucide-react';
import { api, BootstrapResponse, IS_STATIC_MODE, ResumeState } from './api';
import { GlossaryProvider } from './components/GlossaryTerm';
import { HomeView } from './components/HomeView';
import { FirstSaleView } from './components/FirstSaleView';
import { GuidedPracticeView } from './components/GuidedPracticeView';
import { CloseBooksView } from './components/CloseBooksView';
import { DrillsView } from './components/DrillsView';
import { AnalystCasesView } from './components/AnalystCasesView';
import { ReviewView } from './components/ReviewView';

type Section = ResumeState['section'];

export const App: React.FC = () => {
  const [section, setSection] = useState<Section>('home');
  const [bootstrap, setBootstrap] = useState<BootstrapResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [closeChapter, setCloseChapter] = useState<number>(1);
  const [drillTopic, setDrillTopic] = useState<CourseTopicId | 'all'>('all');
  const [drillType, setDrillType] = useState<AccountingDrillType>('statement_impact');
  const [drillMistakeTag, setDrillMistakeTag] = useState<string | undefined>(undefined);
  const [activeCaseId, setActiveCaseId] = useState<string | undefined>(undefined);

  const refresh = useCallback(async () => {
    try {
      const data = await api.bootstrap();
      setBootstrap(data);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  function goToSection(next: Section, label: string, stateJson: Record<string, unknown> = {}) {
    setSection(next);
    if (next !== 'home') {
      api
        .updateResume({ hasStarted: true, section: next, label, stateJson })
        .then(() => refresh())
        .catch(() => {});
    }
  }

  function handleResume() {
    if (!bootstrap) return;
    const rs = bootstrap.resumeState;
    if (rs.section === 'close') {
      const ch = Number(rs.stateJson?.chapterNumber ?? 1);
      setCloseChapter(Number.isFinite(ch) ? ch : 1);
      setSection('close');
      return;
    }
    if (rs.section === 'drills') {
      if (typeof rs.stateJson?.drillType === 'string') {
        setDrillType(rs.stateJson.drillType as AccountingDrillType);
      }
      setSection('drills');
      return;
    }
    if (rs.section === 'cases') {
      if (typeof rs.stateJson?.caseId === 'string') setActiveCaseId(rs.stateJson.caseId);
      setSection('cases');
      return;
    }
    setSection(rs.section === 'home' ? 'first_sale' : rs.section);
  }

  function openDrill(
    targetDrill: AccountingDrillType,
    topic: CourseTopicId | 'all' = 'all',
    mistakeTag?: string,
  ) {
    setDrillTopic(topic);
    setDrillType(targetDrill);
    setDrillMistakeTag(mistakeTag);
    goToSection('drills', `5-Minute Drill · ${targetDrill.replace(/_/g, ' ')}`, {
      drillType: targetDrill,
      topic,
    });
  }

  function openClose(ch: number) {
    setCloseChapter(ch);
    goToSection('close', `Close the Books · Month ${ch}`, { chapterNumber: ch });
  }

  function openCase(caseId: string) {
    setActiveCaseId(caseId);
    goToSection('cases', `Analyst Case · ${caseId}`, { caseId });
  }

  const navItems: { id: Section; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Home', icon: <Home size={15} /> },
    { id: 'first_sale', label: 'First Sale', icon: <Sparkles size={15} /> },
    { id: 'guided', label: 'Guided', icon: <BookOpen size={15} /> },
    { id: 'close', label: 'Close Books', icon: <FileSpreadsheet size={15} /> },
    { id: 'drills', label: '5-Min Drills', icon: <Zap size={15} /> },
    { id: 'cases', label: 'Analyst Cases', icon: <Briefcase size={15} /> },
    { id: 'review', label: 'Review', icon: <ClipboardCheck size={15} /> },
  ];

  const firstSaleCheckpoint = bootstrap?.checkpoints.find((c) => c.key === 'first_sale');
  const openMistakesCount = bootstrap?.mistakes.filter((m) => !m.replayedSolved).length ?? 0;

  return (
    <GlossaryProvider>
      <div className="app-shell">
        <header className="topbar">
          <button type="button" className="brand" onClick={() => setSection('home')}>
            <span className="brand-mark">L</span>
            <span className="brand-title">Ledger Studio</span>
          </button>

          <nav className="nav-tabs" aria-label="Primary navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-tab ${section === item.id ? 'active' : ''}`}
                onClick={() => {
                  if (item.id === 'home') setSection('home');
                  else if (item.id === 'close') openClose(closeChapter);
                  else if (item.id === 'drills') openDrill(drillType, drillTopic);
                  else if (item.id === 'cases') goToSection('cases', 'Analyst Cases');
                  else goToSection(item.id, item.label);
                }}
                data-testid={`nav-${item.id}`}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.id === 'review' && openMistakesCount > 0 && (
                  <span className="badge badge-coral mono" style={{ padding: '1px 6px', fontSize: 10.5 }}>
                    {openMistakesCount}
                  </span>
                )}
              </button>
            ))}
          </nav>

          <div className="row-wrap hide-mobile" style={{ gap: 8 }}>
            <span className="badge badge-emerald">{IS_STATIC_MODE ? 'Offline Ready' : 'Local SQLite'}</span>
          </div>
        </header>

        <main className="main-content">
          {loadError && (
            <div className="callout callout-coral" style={{ marginBottom: 16 }}>
              Could not reach local backend: {loadError}
            </div>
          )}

          {!bootstrap ? (
            <div className="panel">Loading Ledger Studio from local SQLite database…</div>
          ) : (
            <>
              {section === 'home' && (
                <HomeView
                  resumeState={bootstrap.resumeState}
                  progress={bootstrap.progress}
                  onStartFirstSale={() => goToSection('first_sale', 'Work Through My First Sale')}
                  onResume={handleResume}
                  onPracticeTopic={(topic, drill) => openDrill(drill, topic)}
                  onPracticeMistake={(drill, tag) => openDrill(drill, 'all', tag)}
                  onOpenClose={openClose}
                  onOpenCase={openCase}
                />
              )}

              {section === 'first_sale' && (
                <FirstSaleView
                  initialStep={
                    typeof firstSaleCheckpoint?.data?.stage === 'number'
                      ? (firstSaleCheckpoint.data.stage as number)
                      : 0
                  }
                  onMilestoneUnlocked={refresh}
                  onGoToCloseMonth1={() => openClose(1)}
                  onGoToGuided={() => goToSection('guided', 'Guided Transactions')}
                />
              )}

              {section === 'guided' && <GuidedPracticeView onRecorded={refresh} />}

              {section === 'close' && (
                <CloseBooksView
                  initialChapter={closeChapter}
                  onRefresh={refresh}
                  onResumeSync={(ch) => {
                    setCloseChapter(ch);
                    api
                      .updateResume({
                        hasStarted: true,
                        section: 'close',
                        label: `Close the Books · Month ${ch}`,
                        stateJson: { chapterNumber: ch },
                      })
                      .catch(() => {});
                  }}
                />
              )}

              {section === 'drills' && (
                <DrillsView
                  initialTopic={drillTopic}
                  initialDrillType={drillType}
                  focusMistakeTag={drillMistakeTag}
                  onRefresh={refresh}
                />
              )}

              {section === 'cases' && (
                <AnalystCasesView initialCaseId={activeCaseId} onRefresh={refresh} />
              )}

              {section === 'review' && (
                <ReviewView
                  progress={bootstrap.progress}
                  mistakes={bootstrap.mistakes}
                  dbPath={bootstrap.dbPath}
                  onLaunchDrill={(drill, tag) => openDrill(drill, 'all', tag)}
                  onRefresh={refresh}
                />
              )}
            </>
          )}
        </main>
      </div>
    </GlossaryProvider>
  );
};
