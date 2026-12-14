export type RoleCode = 'java_backend' | 'web_frontend';

export type Difficulty = 'basic' | 'intermediate' | 'challenge';

export type QuestionCount = 3 | 4 | 5;

export type AppMode = 'demo' | 'api';

export type TopTab = 'interview' | 'history';

export type InterviewPhase = 'prep' | 'active' | 'finishing' | 'report';

export interface InterviewConfig {
  role: RoleCode;
  difficulty: Difficulty;
  questionCount: QuestionCount;
}

export interface RolePreset {
  code: RoleCode;
  name: string;
  shortName: string;
  sidebarHint: string;
  focusByDifficulty: Record<Difficulty, string>;
  sampleByDifficulty: Record<
    Difficulty,
    {
      question: string;
      hint: string;
    }
  >;
}

export interface InterviewMessage {
  id: string;
  sender: 'interviewer' | 'candidate';
  text: string;
  /** 主问题序号（从 1 开始），追问沿用所属主问题序号 */
  mainQuestionIndex: number;
  isFollowUp?: boolean;
  /** 仅当后端明确返回或可可靠定位用户原话时展示，绝不凭空编造 */
  quotedExcerpt?: string;
  /** 左侧目录展示的简短摘要 */
  summary?: string;
  timestamp: number;
}

export interface DimensionScore {
  key: string;
  label: string;
  score: number;
  maxScore: number;
  note?: string;
}

export interface ImprovementItem {
  id: string;
  title: string;
  evidence?: string;
  quote?: string;
  questionRef?: string;
  practice: string;
}

export interface InterviewReport {
  sessionId: string;
  overallScore: number;
  headlineAdvice: string;
  headlineBasis: string;
  headlineNextStep: string;
  dimensions: DimensionScore[];
  strengths: string[];
  improvements: ImprovementItem[];
  rawSummary?: string;
  /** 标识数据来源：演示报告必须明确告知用户 */
  isDemoReport: boolean;
  generatedAt: number;
}

export interface InterviewRecord {
  id: string;
  sessionId: string;
  config: InterviewConfig;
  startedAt: number;
  endedAt: number;
  durationSeconds: number;
  answerCount: number;
  messages: InterviewMessage[];
  report: InterviewReport | null;
  mode: AppMode;
}

export interface StartSessionResponse {
  sessionId: string;
  questionId: string;
  question: string;
  mainQuestionIndex: number;
  totalQuestions: number;
  summary?: string;
}

export interface AnswerResponse {
  questionId?: string;
  reply?: string;
  isFollowUp: boolean;
  mainQuestionIndex: number;
  totalQuestions: number;
  quotedExcerpt?: string;
  summary?: string;
  shouldFinish: boolean;
}

export interface FaultSimulation {
  timeoutNextAnswer: boolean;
  failNextReport: boolean;
  denyVoicePermission: boolean;
}

export type VoiceState =
  | 'idle'
  | 'consent'
  | 'requesting'
  | 'listening'
  | 'error';

export type VoiceErrorKind =
  | 'permission_denied'
  | 'no_speech'
  | 'unsupported'
  | 'network'
  | 'unknown';
