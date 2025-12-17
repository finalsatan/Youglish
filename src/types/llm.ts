/**
 * LLM API 类型定义
 * 使用 OpenAI 兼容的 API 格式
 */

/**
 * LLM 配置
 */
export interface LLMConfig {
  /** API 基础 URL (如 https://api.openai.com/v1) */
  baseURL: string;
  /** API Key */
  apiKey: string;
  /** 模型名称 (如 gpt-4o-mini) */
  model: string;
}

/**
 * 默认配置
 */
export const DEFAULT_LLM_CONFIG: LLMConfig = {
  baseURL: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-4o-mini'
};

/**
 * 聊天消息角色
 */
export type MessageRole = 'system' | 'user' | 'assistant';

/**
 * 聊天消息
 */
export interface ChatMessage {
  role: MessageRole;
  content: string;
}

/**
 * 聊天请求参数
 */
export interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  max_tokens?: number;
  stream?: boolean;
}

/**
 * 聊天响应 - Usage 信息
 */
export interface ChatUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

/**
 * 聊天响应 - Choice
 */
export interface ChatChoice {
  index: number;
  message: ChatMessage;
  finish_reason: string;
}

/**
 * 聊天响应
 */
export interface ChatResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: ChatChoice[];
  usage?: ChatUsage;
}

/**
 * API 错误响应
 */
export interface APIError {
  error: {
    message: string;
    type: string;
    code?: string;
  };
}

/**
 * 听力测试问题类型
 */
export type QuestionType = 'gist' | 'detail' | 'tone';

/**
 * 听力测试问题
 */
export interface ComprehensionQuestion {
  id: number;
  type: QuestionType;
  text: string;
  timestamp_start: string;
  timestamp_end: string;
  /** 解释为什么这段内容与问题相关 */
  explanation: string;
}

/**
 * 听力测试生成响应
 */
export interface ComprehensionQuestionsResponse {
  questions: ComprehensionQuestion[];
}

/**
 * 词汇条目
 */
export interface VocabItem {
  expression: string;
  context_sentence: string;
  definition: string;
  timestamp: string;
  timestamp_end: string;
  /** 解释为什么这个表达对学习者有用 */
  explanation: string;
}

/**
 * 词汇提取响应
 */
export interface VocabExtractionResponse {
  vocab_list: VocabItem[];
}

/**
 * 填空题
 */
export interface ClozeTest {
  original_text: string;
  cloze_text: string;
  blanks: string[];
  timestamp_start: string;
  timestamp_end: string;
  /** 解释为什么选择这段内容和这些词 */
  explanation: string;
}

/**
 * 填空题生成响应
 */
export interface ClozeTestResponse {
  cloze: ClozeTest;
}

/**
 * 答案评估结果
 */
export interface AnswerEvaluation {
  is_correct: boolean;
  feedback: string;
  hint?: string;
  correct_answer?: string;
}

/**
 * UI 消息（用于聊天界面显示）
 */
export interface UIMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  isLoading?: boolean;
}

/**
 * Quiz 问题的用户答案状态
 */
export interface QuestionAnswer {
  questionId: number;
  userAnswer: string;
  attemptCount: number;
  evaluation?: AnswerEvaluation;
  isSubmitting?: boolean;
}

/**
 * Quiz 状态
 */
export interface QuizState {
  questions: ComprehensionQuestion[];
  answers: Map<number, QuestionAnswer>;
  isGenerating: boolean;
  transcriptSegment: string;
  segmentStartTime: number;
  segmentEndTime: number;
}
