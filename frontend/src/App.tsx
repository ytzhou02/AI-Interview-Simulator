import { useCallback, useRef, useState } from 'react';
import { BrandAvatar } from './components/BrandAvatar';
import { HelpDialog, ModeDialog } from './components/Dialogs';
import { HistoryScreen } from './components/HistoryScreen';
import { InterviewScreen } from './components/InterviewScreen';
import { PrepScreen } from './components/PrepScreen';
import { ReportScreen } from './components/ReportScreen';
import { TopNav, SessionTimer } from './components/TopNav';
import { useInterviewSession } from './hooks/useInterviewSession';
import { useSamplePreview } from './hooks/useTypewriter';
import type {
  AppMode,
  FaultSimulation,
  InterviewConfig,
  TopTab,
} from './types/interview';
import { loadSettings, saveSettings } from './utils/storage';

const DEFAULT_CONFIG: InterviewConfig = {
  role: 'java_backend',
  difficulty: 'intermediate',
  questionCount: 4,
};

const INITIAL_FAULTS: FaultSimulation = {
  timeoutNextAnswer: false,
  failNextReport: false,
  denyVoicePermission: false,
};

export function App() {
  const [settings, setSettings] = useState(() => loadSettings());
  const [faults, setFaults] = useState<FaultSimulation>(INITIAL_FAULTS);
  const faultsRef = useRef<FaultSimulation>(INITIAL_FAULTS);

  const [activeTab, setActiveTab] = useState<TopTab>('interview');
  const [config, setConfig] = useState<InterviewConfig>(DEFAULT_CONFIG);
  const [historyResetSignal, setHistoryResetSignal] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const [finishModalOpen, setFinishModalOpen] = useState(false);

  const samplePreview = useSamplePreview(config);

  const consumeFault = useCallback(
    (key: 'timeoutNextAnswer' | 'failNextReport'): boolean => {
      if (!faultsRef.current[key]) return false;
      const next = { ...faultsRef.current, [key]: false };
      faultsRef.current = next;
      setFaults(next);
      return true;
    },
    [],
  );

  const {
    session,
    records,
    resetToPrep: resetSession,
    start: startSession,
    sendAnswer,
    retryFailedAnswer,
    dismissSendError,
    confirmFinish,
    retryReport,
  } = useInterviewSession({
    config,
    mode: settings.mode,
    apiBaseUrl: settings.apiBaseUrl,
    faults,
    consumeFault,
  });

  const handleSaveModeSettings = (
    nextMode: AppMode,
    nextUrl: string,
    nextFaults: FaultSimulation,
  ) => {
    const nextSettings = { mode: nextMode, apiBaseUrl: nextUrl };
    setSettings(nextSettings);
    faultsRef.current = nextFaults;
    setFaults(nextFaults);
    saveSettings(nextSettings);
  };

  const handleResetToPrep = useCallback(() => {
    samplePreview.suppressAnimation();
    setFinishModalOpen(false);
    resetSession();
    setActiveTab('interview');
  }, [resetSession, samplePreview]);

  const handleStart = async () => {
    const started = await startSession();
    if (started) {
      setFinishModalOpen(false);
      samplePreview.suppressAnimation();
    }
  };

  const handleChangeConfig = (next: InterviewConfig) => {
    samplePreview.onConfigChange(config, next);
    setConfig(next);
  };

  const handleSelectTab = (tab: TopTab) => {
    samplePreview.suppressAnimation();
    if (tab === 'history' && activeTab === 'history') {
      setHistoryResetSignal((n) => n + 1);
    }
    setActiveTab(tab);
  };

  const isInterviewActive = activeTab === 'interview' && session.phase === 'active';
  const isInterviewFinishing =
    activeTab === 'interview' && session.phase === 'finishing';
  const isHistorySplit = activeTab === 'history' && records.length > 0;
  const isViewportLocked = isInterviewActive || isHistorySplit;
  const hideNavTabs = isInterviewActive || isInterviewFinishing;

  const interviewTopActions = isInterviewActive ? (
    <>
      <SessionTimer startedAt={session.startedAt} />
      <button
        type="button"
        className="finish-trigger"
        onClick={() => setFinishModalOpen(true)}
        disabled={session.isAwaitingReply}
      >
        结束面试
      </button>
    </>
  ) : undefined;

  return (
    <div className={`app-frame ${isViewportLocked ? 'is-viewport-locked' : ''}`}>
      <TopNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenHelp={hideNavTabs ? undefined : () => setHelpOpen(true)}
        hideNavTabs={hideNavTabs}
        actions={interviewTopActions}
      />

      {settings.mode === 'demo' && (
        <div className="demo-mode-ribbon" role="status">
          <div className="demo-mode-ribbon-inner">
            <span className="demo-mode-ribbon-text">
              当前为本地演示模式，提问与评分仅用于流程体验
            </span>
            <button
              type="button"
              className="demo-mode-ribbon-action"
              onClick={() => setModeOpen(true)}
            >
              切换模式
            </button>
          </div>
        </div>
      )}

      <main className="app-main">
        {activeTab === 'history' ? (
          <HistoryScreen
            records={records}
            onGoPractice={handleResetToPrep}
            resetSignal={historyResetSignal}
          />
        ) : session.phase === 'prep' ? (
          <PrepScreen
            config={config}
            onChangeConfig={handleChangeConfig}
            onStart={handleStart}
            isStarting={session.isStarting}
            startError={session.startError}
            shouldAnimateSample={samplePreview.shouldAnimate}
            sampleIndex={samplePreview.sampleIndex}
          />
        ) : session.phase === 'active' ? (
          <InterviewScreen
            config={config}
            messages={session.messages}
            currentMainIndex={session.currentMainIndex}
            totalQuestions={session.totalQuestions}
            isAwaitingReply={session.isAwaitingReply}
            sendError={session.sendError}
            failedAnswerDraft={session.failedAnswerDraft}
            simulateDenyVoice={faults.denyVoicePermission}
            finishModalOpen={finishModalOpen}
            onCloseFinishModal={() => setFinishModalOpen(false)}
            onSendAnswer={sendAnswer}
            onRetryFailedAnswer={retryFailedAnswer}
            onDismissSendError={dismissSendError}
            onConfirmFinish={confirmFinish}
          />
        ) : session.phase === 'finishing' ? (
          <div className="finishing-stage animate-in" role="status" aria-live="polite">
            <BrandAvatar state="running" size={34} className="finishing-avatar" />
            <h1 className="finishing-title">正在整理评估报告…</h1>
            <p className="finishing-desc">
              正在结合你的作答与追问表现生成分项反馈，请稍候。
            </p>
          </div>
        ) : session.activeRecord ? (
          <ReportScreen
            record={session.activeRecord}
            reportError={session.reportError}
            isRetryingReport={session.isRetryingReport}
            onRetryReport={retryReport}
            onPracticeAgain={handleResetToPrep}
          />
        ) : null}
      </main>

      <HelpDialog
        open={helpOpen}
        mode={settings.mode}
        onOpenModeSettings={() => setModeOpen(true)}
        onClose={() => setHelpOpen(false)}
      />
      <ModeDialog
        open={modeOpen}
        mode={settings.mode}
        apiBaseUrl={settings.apiBaseUrl}
        faults={faults}
        onSave={handleSaveModeSettings}
        onClose={() => setModeOpen(false)}
      />
    </div>
  );
}

export default App;
