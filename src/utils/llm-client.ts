/**
 * LLM 客户端
 * 实现 OpenAI 兼容的 API 调用
 */

import type {
  LLMConfig,
  ChatMessage,
  ChatRequest,
  ChatResponse,
  APIError,
  ComprehensionQuestion,
  ComprehensionQuestionsResponse,
  AnswerEvaluation,
  VocabItem,
  VocabExtractionResponse,
  ClozeTest,
  ClozeTestResponse
} from '../types/llm';
import {
  buildSystemPrompt,
  buildUserPromptWithContext,
  GENERATE_QUESTIONS_PROMPT,
  buildGenerateQuestionsPrompt,
  buildEvaluateAnswerPrompt,
  formatTranscriptForPrompt,
  EXTRACT_VOCAB_PROMPT,
  GENERATE_CLOZE_PROMPT,
  buildGenerateClozePrompt
} from './prompt-templates';

/** 默认请求超时时间 (ms) */
const DEFAULT_TIMEOUT = 60000;

/** 默认温度参数 */
const DEFAULT_TEMPERATURE = 0.7;

/** 默认最大 token 数 */
const DEFAULT_MAX_TOKENS = 2048;

/**
 * LLM 客户端类
 */
export class LLMClient {
  private config: LLMConfig;
  private abortController: AbortController | null = null;

  constructor(config: LLMConfig) {
    this.config = config;
  }

  /**
   * 更新配置
   */
  updateConfig(config: LLMConfig): void {
    this.config = config;
  }

  /**
   * 发送聊天请求
   * @param messages 消息历史
   * @param options 可选参数
   */
  async chat(
    messages: ChatMessage[],
    options: {
      temperature?: number;
      maxTokens?: number;
      timeout?: number;
    } = {}
  ): Promise<string> {
    const {
      temperature = DEFAULT_TEMPERATURE,
      maxTokens = DEFAULT_MAX_TOKENS,
      timeout = DEFAULT_TIMEOUT
    } = options;

    // 检查配置
    if (!this.config.apiKey) {
      throw new Error('API Key is not configured');
    }

    if (!this.config.baseURL) {
      throw new Error('Base URL is not configured');
    }

    // 构建请求
    const requestBody: ChatRequest = {
      model: this.config.model,
      messages,
      temperature,
      max_tokens: maxTokens,
      stream: false
    };

    // 打印 LLM 输入
    console.log('=== LLM Request ===');
    console.log('Model:', this.config.model);
    console.log('Messages:', JSON.stringify(messages, null, 2));

    // 创建 AbortController 用于超时控制
    this.abortController = new AbortController();
    const timeoutId = setTimeout(() => {
      this.abortController?.abort();
    }, timeout);

    try {
      const url = `${this.config.baseURL.replace(/\/$/, '')}/chat/completions`;

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.config.apiKey}`
        },
        body: JSON.stringify(requestBody),
        signal: this.abortController.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({})) as APIError;
        const errorMessage = errorData.error?.message || `HTTP Error: ${response.status}`;
        throw new Error(errorMessage);
      }

      const data = await response.json() as ChatResponse;

      if (!data.choices || data.choices.length === 0) {
        throw new Error('No response from AI model');
      }

      const responseContent = data.choices[0].message.content;

      // 打印 LLM 输出
      console.log('=== LLM Response ===');
      console.log('Content:', responseContent);

      return responseContent;
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          throw new Error('Request timed out. Please try again.');
        }
        throw error;
      }

      throw new Error('Unknown error occurred');
    } finally {
      this.abortController = null;
    }
  }

  /**
   * 取消当前请求
   */
  cancel(): void {
    this.abortController?.abort();
  }

  /**
   * 测试 API 连接
   * 发送一个简单的请求验证配置是否正确
   */
  async testConnection(): Promise<{ success: boolean; message: string; model?: string }> {
    try {
      const response = await this.chat(
        [{ role: 'user', content: 'Hi, please respond with just "OK".' }],
        { maxTokens: 10, timeout: 15000 }
      );

      return {
        success: true,
        message: 'Connection successful!',
        model: this.config.model
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Connection failed'
      };
    }
  }

  /**
   * 生成听力理解测试题目
   * @param videoTitle 视频标题
   * @param channelName 频道名称
   * @param cues 字幕片段
   * @param previousQuestions 之前已经问过的问题（用于避免重复）
   */
  async generateQuestions(
    videoTitle: string,
    channelName: string,
    cues: Array<{ start: number; text: string }>,
    previousQuestions: string[] = []
  ): Promise<ComprehensionQuestion[]> {
    const transcriptText = formatTranscriptForPrompt(cues);
    const systemPrompt = buildSystemPrompt();

    // 根据是否有历史问题选择不同的 task prompt
    const taskPrompt = previousQuestions.length > 0
      ? buildGenerateQuestionsPrompt(previousQuestions)
      : GENERATE_QUESTIONS_PROMPT;

    // 将视频上下文和任务放在 user prompt 中
    const userPrompt = buildUserPromptWithContext(
      videoTitle,
      channelName,
      transcriptText,
      taskPrompt
    );

    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ];

    const response = await this.chat(messages, { temperature: 0.7, maxTokens: 1024 });
    const parsed = parseJSONResponse<ComprehensionQuestionsResponse>(response);

    // 规范化数据（向后兼容处理）
    return parsed.questions.map(normalizeQuestion);
  }

  /**
   * 评估用户答案
   * @param questionText 问题文本
   * @param userAnswer 用户答案
   * @param relevantTranscript 相关字幕片段
   * @param attemptNumber 尝试次数（1=第一次，2+=后续尝试）
   */
  async evaluateAnswer(
    questionText: string,
    userAnswer: string,
    relevantTranscript: string,
    attemptNumber: number
  ): Promise<AnswerEvaluation> {
    const prompt = buildEvaluateAnswerPrompt(
      questionText,
      userAnswer,
      relevantTranscript,
      attemptNumber
    );

    const messages: ChatMessage[] = [
      { role: 'user', content: prompt }
    ];

    const response = await this.chat(messages, { temperature: 0.5, maxTokens: 512 });
    return parseJSONResponse<AnswerEvaluation>(response);
  }

  /**
   * 提取词汇表达
   * @param videoTitle 视频标题
   * @param channelName 频道名称
   * @param cues 字幕片段
   */
  async extractVocab(
    videoTitle: string,
    channelName: string,
    cues: Array<{ start: number; text: string }>
  ): Promise<VocabItem[]> {
    const transcriptText = formatTranscriptForPrompt(cues);
    const systemPrompt = buildSystemPrompt();

    // 将视频上下文和任务放在 user prompt 中
    const userPrompt = buildUserPromptWithContext(
      videoTitle,
      channelName,
      transcriptText,
      EXTRACT_VOCAB_PROMPT
    );

    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ];

    const response = await this.chat(messages, { temperature: 0.7, maxTokens: 1536 });
    const parsed = parseJSONResponse<VocabExtractionResponse>(response);

    // 规范化数据（向后兼容处理）
    return parsed.vocab_list.map(normalizeVocabItem);
  }

  /**
   * 生成填空练习
   * @param videoTitle 视频标题
   * @param channelName 频道名称
   * @param cues 字幕片段
   * @param previousClozeTexts 之前生成过的原文列表（用于避免重复）
   */
  async generateCloze(
    videoTitle: string,
    channelName: string,
    cues: Array<{ start: number; text: string }>,
    previousClozeTexts: string[] = []
  ): Promise<ClozeTest> {
    const transcriptText = formatTranscriptForPrompt(cues);
    const systemPrompt = buildSystemPrompt();

    // 根据是否有历史记录选择不同的 prompt
    const taskPrompt = previousClozeTexts.length > 0
      ? buildGenerateClozePrompt(previousClozeTexts)
      : GENERATE_CLOZE_PROMPT;

    // 将视频上下文和任务放在 user prompt 中
    const userPrompt = buildUserPromptWithContext(
      videoTitle,
      channelName,
      transcriptText,
      taskPrompt
    );

    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ];

    const response = await this.chat(messages, { temperature: 0.7, maxTokens: 1024 });
    const parsed = parseJSONResponse<ClozeTestResponse>(response);

    // 规范化数据（向后兼容处理）
    return normalizeCloze(parsed.cloze);
  }
}

/**
 * 创建 LLM 客户端实例
 */
export function createLLMClient(config: LLMConfig): LLMClient {
  return new LLMClient(config);
}

/**
 * 解析 JSON 响应（带容错处理）
 * LLM 可能返回带 markdown 代码块的 JSON
 */
export function parseJSONResponse<T>(text: string): T {
  // 移除可能的 markdown 代码块标记
  let cleaned = text.trim();

  // 处理 ```json ... ``` 格式
  const jsonBlockMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonBlockMatch) {
    cleaned = jsonBlockMatch[1].trim();
  }

  // 尝试解析 JSON
  try {
    return JSON.parse(cleaned) as T;
  } catch (error) {
    // 如果解析失败，尝试找到 JSON 对象/数组的边界
    const jsonMatch = cleaned.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[1]) as T;
    }
    throw new Error(`Failed to parse JSON response: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * 规范化 Quiz 问题数据（向后兼容处理）
 * 如果 LLM 返回旧格式，补充默认值
 */
function normalizeQuestion(q: Partial<ComprehensionQuestion>): ComprehensionQuestion {
  return {
    id: q.id ?? 0,
    type: q.type ?? 'detail',
    text: q.text ?? '',
    timestamp_start: q.timestamp_start ?? '0:00',
    timestamp_end: q.timestamp_end ?? q.timestamp_start ?? '0:00',
    explanation: q.explanation ?? ''
  };
}

/**
 * 规范化 Vocab 条目数据（向后兼容处理）
 */
function normalizeVocabItem(item: Partial<VocabItem>): VocabItem {
  const timestamp = item.timestamp ?? '0:00';
  return {
    expression: item.expression ?? '',
    context_sentence: item.context_sentence ?? '',
    definition: item.definition ?? '',
    timestamp: timestamp,
    timestamp_end: item.timestamp_end ?? timestamp,
    explanation: item.explanation ?? ''
  };
}

/**
 * 规范化 Cloze 数据（向后兼容处理）
 */
function normalizeCloze(cloze: Partial<ClozeTest>): ClozeTest {
  const timestamp_start = cloze.timestamp_start ?? '0:00';
  return {
    original_text: cloze.original_text ?? '',
    cloze_text: cloze.cloze_text ?? '',
    blanks: cloze.blanks ?? [],
    timestamp_start: timestamp_start,
    timestamp_end: cloze.timestamp_end ?? timestamp_start,
    explanation: cloze.explanation ?? ''
  };
}
