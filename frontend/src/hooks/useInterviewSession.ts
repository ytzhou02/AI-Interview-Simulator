import { useCallback, useRef, useState } from 'react';
import {
  finishInterview,
  startInterview,
  submitAnswer,
} from '../api/interviewApi';
import type {
  AppMode,
  FaultSimulation,
  InterviewConfig,
  InterviewMessage,
  InterviewPhase,
  InterviewRecord,
  InterviewReport,
} from '../types/interview';
import {
  addRecord,
  loadRecords,
  updateRecordReport,
} from '../utils/storage';

interface SessionState {
  phase: InterviewPhase;
  sessionId: string | null;
  messages: InterviewMessage[];
  currentMainIndex: number;
  totalQuestions: number;
  startedAt: number;
  isStarting: boolean;
  startError: string | null;
  isAwaitingReply: boolean;
  sendError: string | null;
  failedAnswerDraft: string | null;
  activeRecord: InterviewRecord | null;
  reportError: string | null;
  isRetryingReport: boolean;
}

function createInitialSessionState(defaultQuestionCount: number): SessionState {
  return {
    phase: 'prep',
    sessionId: null,
    messages: [],
    currentMainIndex: 1,
    totalQuestions: defaultQuestionCount,
    startedAt: 0,
    isStarting: false,
    startError: null,
    isAwaitingReply: false,
    sendError: null,
    failedAnswerDraft: null,
    activeRecord: null,
    reportError: null,
    isRetryingReport: false,
  };
}

interface UseInterviewSessionOptions {
  config: InterviewConfig;
  mode: AppMode;
  apiBaseUrl: string;
  faults: FaultSimulation;
  consumeFault: (key: 'timeoutNextAnswer' | 'failNextReport') => boolean;
}

export function useInterviewSession({
  config,
  mode,
  apiBaseUrl,
  faults,
  consumeFault,
}: UseInterviewSessionOptions) {
  const [session, setSession] = useState<SessionState>(() =>
    createInitialSessionState(config.questionCount),
  );
  const [records, setRecords] = useState<InterviewRecord[]>(() => loadRecords());

  // 防止过时异步响应污染已重置或新开的会话
  const sessionTokenRef = useRef(0);
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const resetToPrep = useCallback(() => {
    sessionTokenRef.current += 1;
    setSession(createInitialSessionState(config.questionCount));
  }, [config.questionCount]);

  const finalizeSession = useCallback(
    async (
      finalSessionId: string,
      finalMessages: InterviewMessage[],
      sessionStartedAt: number,
      token: number,
    ) => {
      setSession((prev) => ({
        ...prev,
        phase: 'finishing',
        isAwaitingReply: false,
        reportError: null,
      }));

      const endedAt = Date.now();
      const durationSeconds =
        sessionStartedAt > 0
          ? Math.max(0, Math.floor((endedAt - sessionStartedAt) / 1000))
          : 0;
      const answerCount = finalMessages.filter((m) => m.sender === 'candidate').length;
      const shouldFailOnce = consumeFault('failNextReport');

      const commitRecord = (
        report: InterviewReport | null,
        reportError: string | null,
      ) => {
        const record: InterviewRecord = {
          id: `rec_${endedAt}_${Math.random().toString(36).slice(2, 6)}`,
          sessionId: finalSessionId,
          config: { ...config },
          startedAt: sessionStartedAt,
          endedAt,
          durationSeconds,
          answerCount,
          messages: finalMessages,
          report,
          mode,
        };
        setRecords(addRecord(record));
        setSession((prev) => ({
          ...prev,
          activeRecord: record,
          reportError,
          phase: 'report',
        }));
      };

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
        commitRecord(report, null);
      } catch (err) {
        if (token !== sessionTokenRef.current) return;
        const errMsg =
          err instanceof Error
            ? err.message
            : '评估报告生成失败，请点击重新获取。';
        commitRecord(null, errMsg);
      }
    },
    [apiBaseUrl, config, consumeFault, faults, mode],
  );

  const start = useCallback(async (): Promise<boolean> => {
    if (sessionRef.current.isStarting) return false;
    const token = ++sessionTokenRef.current;

    setSession((prev) => ({
      ...prev,
      isStarting: true,
      startError: null,
    }));

    try {
      const res = await startInterview(config, {
        mode,
        baseUrl: apiBaseUrl,
        faults,
      });

      if (token !== sessionTokenRef.current) return false;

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

      setSession({
        ...createInitialSessionState(res.totalQuestions),
        phase: 'active',
        sessionId: res.sessionId,
        messages: [firstMessage],
        currentMainIndex: res.mainQuestionIndex,
        totalQuestions: res.totalQuestions,
        startedAt: now,
      });
      return true;
    } catch (err) {
      if (token !== sessionTokenRef.current) return false;
      setSession((prev) => ({
        ...prev,
        isStarting: false,
        startError:
          err instanceof Error
            ? err.message
            : '无法开始面试，请检查网络或运行模式设置。',
      }));
      return false;
    }
  }, [apiBaseUrl, config, faults, mode]);

  const sendAnswer = useCallback(
    async (answerText: string) => {
      const current = sessionRef.current;
      if (!current.sessionId || current.isAwaitingReply) return;

      const token = sessionTokenRef.current;
      const now = Date.now();
      const prevMessages = current.messages;
      const candidateMsg: InterviewMessage = {
        id: `ans-${now}`,
        sender: 'candidate',
        text: answerText,
        mainQuestionIndex: current.currentMainIndex,
        timestamp: now,
      };

      const nextMessages = [...prevMessages, candidateMsg];
      setSession((prev) => ({
        ...prev,
        messages: nextMessages,
        isAwaitingReply: true,
        sendError: null,
        failedAnswerDraft: null,
      }));

      const shouldTimeoutOnce = consumeFault('timeoutNextAnswer');

      try {
        const res = await submitAnswer(
          {
            sessionId: current.sessionId,
            answer: answerText,
            totalQuestions: current.totalQuestions,
          },
          {
            mode,
            baseUrl: apiBaseUrl,
            faults: { ...faults, timeoutNextAnswer: shouldTimeoutOnce },
          },
        );

        if (token !== sessionTokenRef.current) return;

        if (res.shouldFinish) {
          await finalizeSession(
            current.sessionId,
            nextMessages,
            current.startedAt,
            token,
          );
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

        setSession((prev) => ({
          ...prev,
          currentMainIndex: res.mainQuestionIndex,
          totalQuestions: res.totalQuestions,
          messages: [...nextMessages, replyMsg],
          isAwaitingReply: false,
        }));
      } catch (err) {
        if (token !== sessionTokenRef.current) return;
        // 撤回尚未被后端接收的乐观消息，并完整保留原回答供重试或编辑
        setSession((prev) => ({
          ...prev,
          messages: prevMessages,
          failedAnswerDraft: answerText,
          sendError:
            err instanceof Error
              ? err.message
              : '网络超时，你的回答已保留，请重试发送。',
          isAwaitingReply: false,
        }));
      }
    },
    [apiBaseUrl, consumeFault, faults, finalizeSession, mode],
  );

  const retryFailedAnswer = useCallback(() => {
    const current = sessionRef.current;
    if (!current.failedAnswerDraft || current.isAwaitingReply) return;
    void sendAnswer(current.failedAnswerDraft);
  }, [sendAnswer]);

  const dismissSendError = useCallback(() => {
    setSession((prev) => ({ ...prev, sendError: null }));
  }, []);

  const confirmFinish = useCallback(() => {
    const current = sessionRef.current;
    if (!current.sessionId) return;
    void finalizeSession(
      current.sessionId,
      current.messages,
      current.startedAt,
      sessionTokenRef.current,
    );
  }, [finalizeSession]);

  const retryReport = useCallback(async () => {
    const current = sessionRef.current;
    if (!current.activeRecord || current.isRetryingReport) return;

    const record = current.activeRecord;
    const token = sessionTokenRef.current;

    setSession((prev) => ({
      ...prev,
      isRetryingReport: true,
      reportError: null,
    }));

    try {
      const report = await finishInterview(
        {
          sessionId: record.sessionId,
          messages: record.messages,
          config: record.config,
        },
        {
          mode: record.mode,
          baseUrl: apiBaseUrl,
          faults: { ...faults, failNextReport: false },
        },
      );

      if (token !== sessionTokenRef.current) return;

      const updated: InterviewRecord = { ...record, report };
      setRecords(updateRecordReport(record.id, report));
      setSession((prev) => ({
        ...prev,
        activeRecord: updated,
        isRetryingReport: false,
      }));
    } catch (err) {
      if (token !== sessionTokenRef.current) return;
      setSession((prev) => ({
        ...prev,
        reportError:
          err instanceof Error
            ? err.message
            : '重新获取报告失败，请稍后再试。',
        isRetryingReport: false,
      }));
    }
  }, [apiBaseUrl, faults]);

  return {
    session,
    records,
    resetToPrep,
    start,
    sendAnswer,
    retryFailedAnswer,
    dismissSendError,
    confirmFinish,
    retryReport,
  };
}
