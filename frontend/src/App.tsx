import { useCallback, useEffect, useRef, useState } from 'react';
import {
  finishInterview,
  startInterview,
  submitAnswer,
} from './api/interviewApi';
import { HelpDialog, ModeDialog } from './components/Dialogs';
import { HistoryScreen } from './components/HistoryScreen';
import { InterviewScreen } from './components/InterviewScreen';
import { PrepScreen } from './components/PrepScreen';
import { ReportScreen } from './components/ReportScreen';
import { TopNav } from './components/TopNav';
import type {
  AppMode,
  FaultSimulation,
  InterviewConfig,
  InterviewMessage,
  InterviewPhase,
  InterviewRecord,
  TopTab,
} from './types/interview';
import {
  addRecord,
  loadRecords,
  loadSettings,
  saveSettings,
  updateRecordReport,
} from './utils/storage';

const DEFAULT_CONFIG: InterviewConfig = {
  role: 'java_backend',
  difficulty: 'intermediate',
  questionCount: 4,
};

export function App() {
  const initialSettings = loadSettings();

  const [mode, setMode] = useState<AppMode>(initialSettings.mode);
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(initialSettings.apiBaseUrl);
  const [faults, setFaults] = useState<FaultSimulation>({
    timeoutNextAnswer: false,
    failNextReport: false,
    denyVoicePermission: false,
  });

  const [activeTab, setActiveTab] = useState<TopTab>('interview');
  const [phase, setPhase] = useState<InterviewPhase>('prep');
  const [config, setConfig] = useState<InterviewConfig>(DEFAULT_CONFIG);

  // 当前会话状态（每场严格隔离，重新开始彻底清空）
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [currentQuestionId, setCurrentQuestionId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<InterviewMessage[]>([]);
  const [currentMainIndex, setCurrentMainIndex] = useState(1);
  const [totalQuestions, setTotalQuestions] = useState<number>(DEFAULT_CONFIG.questionCount);
  const [startedAt, setStartedAt] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [isAwaitingReply, setIsAwaitingReply] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [failedAnswerDraft, setFailedAnswerDraft] = useState<string | null>(null);

  const [activeRecord, setActiveRecord] = useState<InterviewRecord | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [isRetryingReport, setIsRetryingReport] = useState(false);

  // 面试记录列表与历史回看
  const [records, setRecords] = useState<InterviewRecord[]>(() => loadRecords());
  const [viewingHistoryRecord, setViewingHistoryRecord] =
    useState<InterviewRecord | null>(null);

  // 弹窗
  const [helpOpen, setHelpOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);

  // 防止过时请求污染新会话
  const sessionTokenRef = useRef(0);

  // 进行中计时器
  useEffect(() => {
    if (phase !== 'active') return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const handleSaveModeSettings = (
    nextMode: AppMode,
    nextUrl: string,
    nextFaults: FaultSimulation,
  ) => {
    setMode(nextMode);
    setApiBaseUrl(nextUrl);
    setFaults(nextFaults);
    saveSettings({ mode: nextMode, apiBaseUrl: nextUrl });
  };

  const resetToPrep = useCallback(() => {
    sessionTokenRef.current += 1;
    setPhase('prep');
    setActiveTab('interview');
    setViewingHistoryRecord(null);
    setSessionId(null);
    setCurrentQuestionId(undefined);
    setMessages([]);
    setCurrentMainIndex(1);
    setElapsedSeconds(0);
    setStartError(null);
    setSendError(null);
    setFailedAnswerDraft(null);
    setIsAwaitingReply(false);
    setActiveRecord(null);
    setReportError(null);
  }, []);

  const handleStart = async () => {
    if (isStarting) return;
    setIsStarting(true);
    setStartError(null);

    const token = ++sessionTokenRef.current;

    try {
      const res = await startInterview(config, {
        mode,
        baseUrl: apiBaseUrl,
        faults,
      });

      if (token !== sessionTokenRef.current) return;

      const now = Date.now();
      const firstMessage: InterviewMessage = {
        id: res.questionId || `q-${now}`,
        sender: 'interviewer',
        text: res.question,
        mainQuestionIndex: res.mainQuestionIndex,
        isFollowUp: false,
        summary: res.summary,
        timestamp: now,
      };

      setSessionId(res.sessionId);
      setCurrentQuestionId(res.questionId);
      setMessages([firstMessage]);
      setCurrentMainIndex(res.mainQuestionIndex);
      setTotalQuestions(res.totalQuestions);
      setStartedAt(now);
      setElapsedSeconds(0);
      setSendError(null);
      setFailedAnswerDraft(null);
      setActiveRecord(null);
      setReportError(null);
      setPhase('active');
    } catch (err) {
      if (token !== sessionTokenRef.current) return;
      setStartError(
        err instanceof Error ? err.message : '无法开始面试，请检查网络或运行模式设置。',
      );
    } finally {
      if (token === sessionTokenRef.current) {
        setIsStarting(false);
      }
    }
  };

  const finalizeSession = useCallback(
    async (
      finalSessionId: string,
      finalMessages: InterviewMessage[],
      durationSec: number,
      token: number,
    ) => {
      setPhase('finishing');
      setReportError(null);

      const endedAt = Date.now();
      const answerCount = finalMessages.filter((m) => m.sender === 'candidate').length;
      const shouldFailOnce = faults.failNextReport;

      if (shouldFailOnce) {
        setFaults((prev) => ({ ...prev, failNextReport: false }));
      }

      try {
        const report = await finishInterview(
          {
            sessionId: finalSessionId,
            messages: finalMessages,
            config,
          },
          {
            mode,
            baseUrl: apiBaseUrl,
            faults: { ...faults, failNextReport: shouldFailOnce },
          },
        );

        if (token !== sessionTokenRef.current) return;

        const record: InterviewRecord = {
          id: `rec_${endedAt}_${Math.random().toString(36).slice(2, 6)}`,
          sessionId: finalSessionId,
          config: { ...config },
          startedAt,
          endedAt,
          durationSeconds: durationSec,
          answerCount,
          messages: finalMessages,
          report,
          mode,
        };

        setActiveRecord(record);
        setRecords(addRecord(record));
        setPhase('report');
      } catch (err) {
        if (token !== sessionTokenRef.current) return;

        const errMsg =
          err instanceof Error
            ? err.message
            : '评估报告生成失败，请点击重新获取。';

        const recordWithoutReport: InterviewRecord = {
          id: `rec_${endedAt}_${Math.random().toString(36).slice(2, 6)}`,
          sessionId: finalSessionId,
          config: { ...config },
          startedAt,
          endedAt,
          durationSeconds: durationSec,
          answerCount,
          messages: finalMessages,
          report: null,
          mode,
        };

        setActiveRecord(recordWithoutReport);
        setRecords(addRecord(recordWithoutReport));
        setReportError(errMsg);
        setPhase('report');
      }
    },
    [apiBaseUrl, config, faults, mode, startedAt],
  );

  const handleSendAnswer = async (answerText: string) => {
    if (!sessionId || isAwaitingReply) return;

    const token = sessionTokenRef.current;
    const now = Date.now();

    const candidateMsg: InterviewMessage = {
      id: `ans-${now}`,
      sender: 'candidate',
      text: answerText,
      mainQuestionIndex: currentMainIndex,
      timestamp: now,
    };

    const nextMessages = [...messages, candidateMsg];
    setMessages(nextMessages);
    setIsAwaitingReply(true);
    setSendError(null);
    setFailedAnswerDraft(null);

    const shouldTimeoutOnce = faults.timeoutNextAnswer;
    if (shouldTimeoutOnce) {
      setFaults((prev) => ({ ...prev, timeoutNextAnswer: false }));
    }

    try {
      const res = await submitAnswer(
        {
          sessionId,
          questionId: currentQuestionId,
          answer: answerText,
        },
        {
          mode,
          baseUrl: apiBaseUrl,
          faults: { ...faults, timeoutNextAnswer: shouldTimeoutOnce },
        },
      );

      if (token !== sessionTokenRef.current) return;

      if (res.shouldFinish) {
        setIsAwaitingReply(false);
        await finalizeSession(sessionId, nextMessages, elapsedSeconds, token);
        return;
      }

      const replyMsg: InterviewMessage = {
        id: res.questionId || `q-${Date.now()}`,
        sender: 'interviewer',
        text: res.reply || '',
        mainQuestionIndex: res.mainQuestionIndex,
        isFollowUp: res.isFollowUp,
        quotedExcerpt: res.quotedExcerpt,
        summary: res.summary,
        timestamp: Date.now(),
      };

      setCurrentQuestionId(res.questionId);
      setCurrentMainIndex(res.mainQuestionIndex);
      setTotalQuestions(res.totalQuestions);
      setMessages([...nextMessages, replyMsg]);
      setIsAwaitingReply(false);
    } catch (err) {
      if (token !== sessionTokenRef.current) return;
      // 撤回尚未被后端接收的乐观消息，并完整保留原回答供重试或编辑
      setMessages(messages);
      setFailedAnswerDraft(answerText);
      setSendError(
        err instanceof Error
          ? err.message
          : '网络超时，你的回答已保留，请重试发送。',
      );
      setIsAwaitingReply(false);
    }
  };

  const handleRetryFailedAnswer = () => {
    if (!failedAnswerDraft || isAwaitingReply) return;
    const toSend = failedAnswerDraft;
    setFailedAnswerDraft(null);
    setSendError(null);
    void handleSendAnswer(toSend);
  };

  const handleConfirmFinish = () => {
    if (!sessionId) return;
    void finalizeSession(
      sessionId,
      messages,
      elapsedSeconds,
      sessionTokenRef.current,
    );
  };

  const handleRetryReport = async () => {
    if (!activeRecord || isRetryingReport) return;
    setIsRetryingReport(true);
    setReportError(null);

    try {
      const report = await finishInterview(
        {
          sessionId: activeRecord.sessionId,
          messages: activeRecord.messages,
          config: activeRecord.config,
        },
        {
          mode: activeRecord.mode,
          baseUrl: apiBaseUrl,
          faults: { ...faults, failNextReport: false },
        },
      );

      const updated: InterviewRecord = { ...activeRecord, report };
      setActiveRecord(updated);
      setRecords(updateRecordReport(activeRecord.id, report));
    } catch (err) {
      setReportError(
        err instanceof Error ? err.message : '重新获取报告失败，请稍后再试。',
      );
    } finally {
      setIsRetryingReport(false);
    }
  };

  const handleSelectTab = (tab: TopTab) => {
    setActiveTab(tab);
    if (tab === 'history') {
      setViewingHistoryRecord(null);
    }
  };

  return (
    <>
      <TopNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        mode={mode}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenModeSettings={() => setModeOpen(true)}
      />

      <main className="app-main">
        {activeTab === 'history' ? (
          viewingHistoryRecord ? (
            <ReportScreen
              record={viewingHistoryRecord}
              reportError={null}
              isRetryingReport={false}
              fromHistory
              onPracticeAgain={resetToPrep}
              onBackToHistory={() => setViewingHistoryRecord(null)}
            />
          ) : (
            <HistoryScreen
              records={records}
              onSelectRecord={(rec) => setViewingHistoryRecord(rec)}
              onGoPractice={resetToPrep}
            />
          )
        ) : phase === 'prep' ? (
          <PrepScreen
            config={config}
            onChangeConfig={setConfig}
            onStart={handleStart}
            isStarting={isStarting}
            startError={startError}
          />
        ) : phase === 'active' ? (
          <InterviewScreen
            config={config}
            messages={messages}
            currentMainIndex={currentMainIndex}
            totalQuestions={totalQuestions}
            elapsedSeconds={elapsedSeconds}
            isAwaitingReply={isAwaitingReply}
            sendError={sendError}
            failedAnswerDraft={failedAnswerDraft}
            simulateDenyVoice={faults.denyVoicePermission}
            onSendAnswer={handleSendAnswer}
            onRetryFailedAnswer={handleRetryFailedAnswer}
            onDismissSendError={() => setSendError(null)}
            onConfirmFinish={handleConfirmFinish}
          />
        ) : phase === 'finishing' ? (
          <div className="finishing-stage animate-in" role="status" aria-live="polite">
            <h1 className="finishing-title">正在整理评估报告…</h1>
            <p className="finishing-desc">
              正在结合你的作答与追问表现生成分项反馈，请稍候。
            </p>
          </div>
        ) : activeRecord ? (
          <ReportScreen
            record={activeRecord}
            reportError={reportError}
            isRetryingReport={isRetryingReport}
            onRetryReport={handleRetryReport}
            onPracticeAgain={resetToPrep}
          />
        ) : null}
      </main>

      <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
      <ModeDialog
        open={modeOpen}
        mode={mode}
        apiBaseUrl={apiBaseUrl}
        faults={faults}
        onSave={handleSaveModeSettings}
        onClose={() => setModeOpen(false)}
      />
    </>
  );
}

export default App;
