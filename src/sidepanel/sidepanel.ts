/**
 * Side Panel Script for YouTube AI English Coach
 * 负责：
 * 1. 显示视频信息和字幕
 * 2. 管理 LLM 配置
 * 3. 处理用户交互（聊天、测验、词汇）
 *
 * 注意：Side Panel 是持久化的，可以存储状态
 */

import type { SubtitleData, SubtitleCue } from '../types/youtube';
import type { LLMConfig, ChatMessage, UIMessage, ComprehensionQuestion, QuestionAnswer, AnswerEvaluation, VocabItem, ClozeTest } from '../types/llm';
import { DEFAULT_LLM_CONFIG } from '../types/llm';
import { LLMClient, createLLMClient } from '../utils/llm-client';
import { saveConfig, getConfig, isConfigured } from '../utils/config-manager';
import {
  buildSystemPrompt,
  buildUserPromptWithContext,
  buildChatPrompt,
  formatTranscriptForPrompt,
  NO_TRANSCRIPT_PROMPT
} from '../utils/prompt-templates';
import { getSubtitleSegment } from '../utils/subtitle-parser';

console.log('YouTube AI English Coach: Side panel loaded');

// ============ 状态管理 ============

/** 当前视频的字幕数据 */
let currentSubtitleData: SubtitleData | null = null;

/** LLM 客户端实例 */
let llmClient: LLMClient | null = null;

/** 聊天历史 */
let chatHistory: ChatMessage[] = [];

/** UI 消息列表 */
let uiMessages: UIMessage[] = [];

/** 是否正在等待 AI 回复 */
let isWaitingForResponse = false;

// ============ Quiz 状态 ============

/** 当前 Quiz 的问题列表 */
let quizQuestions: ComprehensionQuestion[] = [];

/** 用户答案状态 (questionId -> QuestionAnswer) */
let quizAnswers: Map<number, QuestionAnswer> = new Map();

/** 是否正在生成 Quiz */
let isGeneratingQuiz = false;

/** Quiz 使用的字幕片段 */
let quizTranscriptSegment: SubtitleCue[] = [];

/** 当前显示模式：'chat' 或 'quiz' */
let currentMode: 'chat' | 'quiz' | 'vocab' | 'cloze' | 'subtitles' = 'chat';

/** 历史问题列表（用于避免生成重复问题） */
let previousQuestionTexts: string[] = [];

// ============ Vocab 状态 ============

/** 当前词汇列表 */
let vocabList: VocabItem[] = [];

/** 是否正在提取词汇 */
let isExtractingVocab = false;

// ============ Cloze 状态 ============

/** 当前填空练习 */
let currentCloze: ClozeTest | null = null;

/** 填空答案（索引 -> 用户答案） */
let clozeAnswers: Map<number, string> = new Map();

/** 是否正在生成填空 */
let isGeneratingCloze = false;

/** 填空是否已提交检查 */
let clozeSubmitted = false;

/** 历史填空原文列表（用于避免生成重复内容） */
let previousClozeTexts: string[] = [];

// ============ DOM 元素引用 ============

// 设置相关
const settingsBtn = document.getElementById('settingsBtn') as HTMLButtonElement;
const settingsModal = document.getElementById('settingsModal') as HTMLDivElement;
const closeSettingsBtn = document.getElementById('closeSettingsBtn') as HTMLButtonElement;
const saveConfigBtn = document.getElementById('saveConfigBtn') as HTMLButtonElement;
const cancelConfigBtn = document.getElementById('cancelConfigBtn') as HTMLButtonElement;
const toggleApiKeyBtn = document.getElementById('toggleApiKeyBtn') as HTMLButtonElement;
const testConnectionBtn = document.getElementById('testConnectionBtn') as HTMLButtonElement;
const testBtnText = document.getElementById('testBtnText') as HTMLSpanElement;
const testBtnSpinner = document.getElementById('testBtnSpinner') as HTMLSpanElement;
const testResult = document.getElementById('testResult') as HTMLDivElement;

// 表单元素
const baseUrlInput = document.getElementById('baseUrlInput') as HTMLInputElement;
const apiKeyInput = document.getElementById('apiKeyInput') as HTMLInputElement;
const modelInput = document.getElementById('modelInput') as HTMLInputElement;

// 视频信息
const videoInfoSection = document.getElementById('videoInfoSection') as HTMLElement;
const videoInfoHeader = document.getElementById('videoInfoHeader') as HTMLDivElement;
const videoInfoContent = document.getElementById('videoInfoContent') as HTMLDivElement;
const configHint = document.getElementById('configHint') as HTMLParagraphElement;

// 聊天相关
const chatMessages = document.getElementById('chatMessages') as HTMLDivElement;
const userInput = document.getElementById('userInput') as HTMLTextAreaElement;
const sendBtn = document.getElementById('sendBtn') as HTMLButtonElement;

// 功能按钮
const generateQuizBtn = document.getElementById('generateQuizBtn') as HTMLButtonElement;
const extractVocabBtn = document.getElementById('extractVocabBtn') as HTMLButtonElement;
const generateClozeBtn = document.getElementById('generateClozeBtn') as HTMLButtonElement;
const viewSubtitlesBtn = document.getElementById('viewSubtitlesBtn') as HTMLButtonElement;

// ============ 初始化 ============

async function initialize() {
  // 加载配置
  const config = await getConfig();
  if (config.apiKey) {
    llmClient = createLLMClient(config);
    configHint?.classList.add('hidden');
  }

  // 设置视频信息折叠功能
  videoInfoHeader?.addEventListener('click', () => {
    videoInfoSection?.classList.toggle('collapsed');
  });

  // 设置输入框自动调整高度
  userInput?.addEventListener('input', () => {
    userInput.style.height = 'auto';
    userInput.style.height = Math.min(userInput.scrollHeight, 120) + 'px';
  });

  // Enter 键发送（Shift+Enter 换行）
  userInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  });
}

initialize();

// ============ 设置模态框 ============

settingsBtn?.addEventListener('click', () => {
  settingsModal?.classList.remove('hidden');
  loadConfigToForm();
  // 重置测试结果
  testResult?.classList.add('hidden');
});

closeSettingsBtn?.addEventListener('click', () => {
  settingsModal?.classList.add('hidden');
});

cancelConfigBtn?.addEventListener('click', () => {
  settingsModal?.classList.add('hidden');
});

toggleApiKeyBtn?.addEventListener('click', () => {
  if (apiKeyInput) {
    apiKeyInput.type = apiKeyInput.type === 'password' ? 'text' : 'password';
  }
});

saveConfigBtn?.addEventListener('click', async () => {
  const config: LLMConfig = {
    baseURL: baseUrlInput?.value || DEFAULT_LLM_CONFIG.baseURL,
    apiKey: apiKeyInput?.value || '',
    model: modelInput?.value || DEFAULT_LLM_CONFIG.model
  };

  await saveConfig(config);

  // 更新或创建 LLM 客户端
  if (config.apiKey) {
    llmClient = createLLMClient(config);
    configHint?.classList.add('hidden');
  } else {
    llmClient = null;
    configHint?.classList.remove('hidden');
  }

  settingsModal?.classList.add('hidden');
  showNotification('Configuration saved!');
});

// 测试连接
testConnectionBtn?.addEventListener('click', async () => {
  const config: LLMConfig = {
    baseURL: baseUrlInput?.value || DEFAULT_LLM_CONFIG.baseURL,
    apiKey: apiKeyInput?.value || '',
    model: modelInput?.value || DEFAULT_LLM_CONFIG.model
  };

  if (!config.apiKey) {
    showTestResult(false, 'Please enter an API key');
    return;
  }

  // 显示加载状态
  testBtnText.textContent = 'Testing...';
  testBtnSpinner?.classList.remove('hidden');
  testConnectionBtn.disabled = true;
  testResult?.classList.add('hidden');

  try {
    const testClient = createLLMClient(config);
    const result = await testClient.testConnection();

    if (result.success) {
      showTestResult(true, `Connected successfully! Model: ${result.model}`);
    } else {
      showTestResult(false, result.message);
    }
  } catch (error) {
    showTestResult(false, error instanceof Error ? error.message : 'Connection failed');
  } finally {
    testBtnText.textContent = 'Test Connection';
    testBtnSpinner?.classList.add('hidden');
    testConnectionBtn.disabled = false;
  }
});

function showTestResult(success: boolean, message: string) {
  if (testResult) {
    testResult.textContent = message;
    testResult.className = `test-result ${success ? 'success' : 'error'}`;
    testResult.classList.remove('hidden');
  }
}

async function loadConfigToForm() {
  const config = await getConfig();
  if (baseUrlInput) baseUrlInput.value = config.baseURL;
  if (apiKeyInput) apiKeyInput.value = config.apiKey;
  if (modelInput) modelInput.value = config.model;
}

// ============ 消息监听 ============

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Side panel received message:', message.type);

  if (message.type === 'VIDEO_CHANGED') {
    handleVideoChanged(message.videoId);
    sendResponse({ success: true });
  }

  if (message.type === 'SUBTITLE_DATA_READY') {
    handleSubtitleDataReady(message.data);
    sendResponse({ success: true });
  }

  if (message.type === 'SUBTITLE_EXTRACTION_FAILED') {
    handleSubtitleExtractionFailed(message.error);
    sendResponse({ success: true });
  }

  return true;
});

function handleVideoChanged(videoId: string | null) {
  // 重置状态
  currentSubtitleData = null;
  chatHistory = [];
  uiMessages = [];

  // 重置 Quiz 状态
  quizQuestions = [];
  quizAnswers = new Map();
  isGeneratingQuiz = false;
  quizTranscriptSegment = [];
  currentMode = 'chat';
  previousQuestionTexts = []; // 重置历史问题

  // 重置 Vocab 状态
  vocabList = [];
  isExtractingVocab = false;

  // 重置 Cloze 状态
  currentCloze = null;
  clozeAnswers = new Map();
  isGeneratingCloze = false;
  clozeSubmitted = false;
  previousClozeTexts = []; // 重置历史填空

  // 显示加载状态
  if (videoInfoContent) {
    videoInfoContent.innerHTML = `
      <div class="video-meta">
        <p class="status loading">Loading new video...</p>
        ${videoId ? `<p style="font-size: 11px; color: #999;">ID: ${videoId}</p>` : ''}
      </div>
    `;
  }

  // 显示加载中消息
  showLoadingInChat();
}

function handleSubtitleDataReady(data: SubtitleData) {
  currentSubtitleData = data;
  displayVideoInfo(data);
  showWelcomeMessage(data);
}

function handleSubtitleExtractionFailed(error: string) {
  if (videoInfoContent) {
    videoInfoContent.innerHTML = `
      <div class="error-message">
        <p class="status error">Failed to load subtitles</p>
        <p>${escapeHtml(error)}</p>
        <p class="hint">Make sure the video has English subtitles available.</p>
      </div>
    `;
  }

  // 清空聊天区域并显示错误
  if (chatMessages) {
    chatMessages.innerHTML = `
      <div class="chat-message system">
        Unable to extract subtitles. Please try a different video with English subtitles.
      </div>
    `;
  }
}

// ============ 显示函数 ============

function displayVideoInfo(data: SubtitleData) {
  if (!videoInfoContent) return;

  const trackType = data.track.isAutoGenerated ? 'Auto' : 'Manual';
  const duration = data.metadata.duration ? formatDuration(data.metadata.duration) : 'Unknown';

  videoInfoContent.innerHTML = `
    <div class="video-meta">
      <p><strong>Title:</strong> ${escapeHtml(data.metadata.title)}</p>
      <p><strong>Channel:</strong> ${escapeHtml(data.metadata.channelName)}</p>
      <p><strong>Duration:</strong> ${duration}</p>
      <p><strong>Subtitles:</strong> ${trackType} (${data.track.languageCode})</p>
      <p><span class="status success">${data.cues.length} segments loaded</span></p>
    </div>
  `;
}

function showLoadingInChat() {
  if (!chatMessages) return;

  chatMessages.innerHTML = `
    <div class="loading-message">
      <div class="spinner"></div>
      <p>Extracting subtitles...</p>
    </div>
  `;
}

function showWelcomeMessage(data: SubtitleData) {
  if (!chatMessages) return;

  chatMessages.innerHTML = `
    <div class="chat-message assistant">
      <p>Hi! I've loaded the subtitles for "<strong>${escapeHtml(data.metadata.title)}</strong>".</p>
      <p style="margin-top: 8px;">I found ${data.cues.length} subtitle segments. Here's what you can do:</p>
      <ul style="margin: 8px 0; padding-left: 20px;">
        <li><strong>Quiz</strong> - Test your comprehension</li>
        <li><strong>Vocab</strong> - Extract idiomatic expressions</li>
        <li><strong>Cloze</strong> - Fill-in-the-blank exercises</li>
        <li><strong>Subs</strong> - View all subtitles</li>
        <li>Or just ask me questions about the content!</li>
      </ul>
    </div>
  `;

  uiMessages = [{
    id: generateId(),
    role: 'assistant',
    content: 'Welcome message displayed',
    timestamp: Date.now()
  }];
}

// ============ 聊天功能 ============

sendBtn?.addEventListener('click', handleSendMessage);

async function handleSendMessage() {
  const message = userInput?.value.trim();
  if (!message || isWaitingForResponse) return;

  // 检查配置
  if (!llmClient) {
    addSystemMessage('Please configure your API settings first (click the gear icon).');
    return;
  }

  // 检查是否有字幕数据
  if (!currentSubtitleData) {
    addSystemMessage('Please navigate to a YouTube video with subtitles first.');
    return;
  }

  // 清空输入框
  userInput.value = '';
  userInput.style.height = 'auto';

  // 添加用户消息到界面
  addUserMessage(message);

  // 发送到 LLM
  await sendToLLM(message);
}

function addUserMessage(content: string) {
  const messageEl = document.createElement('div');
  messageEl.className = 'chat-message user';
  messageEl.textContent = content;
  chatMessages?.appendChild(messageEl);
  scrollToBottom();

  uiMessages.push({
    id: generateId(),
    role: 'user',
    content,
    timestamp: Date.now()
  });
}

function addAssistantMessage(content: string) {
  // 移除加载指示器（如果有）
  const loadingEl = chatMessages?.querySelector('.chat-message.loading');
  loadingEl?.remove();

  const messageEl = document.createElement('div');
  messageEl.className = 'chat-message assistant';
  messageEl.innerHTML = formatMessageContent(content);
  chatMessages?.appendChild(messageEl);
  scrollToBottom();

  uiMessages.push({
    id: generateId(),
    role: 'assistant',
    content,
    timestamp: Date.now()
  });
}

function addSystemMessage(content: string) {
  const messageEl = document.createElement('div');
  messageEl.className = 'chat-message system';
  messageEl.textContent = content;
  chatMessages?.appendChild(messageEl);
  scrollToBottom();
}

function showTypingIndicator() {
  const loadingEl = document.createElement('div');
  loadingEl.className = 'chat-message assistant loading';
  loadingEl.innerHTML = `
    <div class="typing-indicator">
      <span></span>
      <span></span>
      <span></span>
    </div>
  `;
  chatMessages?.appendChild(loadingEl);
  scrollToBottom();
}

function removeTypingIndicator() {
  const loadingEl = chatMessages?.querySelector('.chat-message.loading');
  loadingEl?.remove();
}

async function sendToLLM(userMessage: string) {
  if (!llmClient || !currentSubtitleData) return;

  isWaitingForResponse = true;
  sendBtn.disabled = true;
  showTypingIndicator();

  try {
    // 使用全部字幕
    const transcriptText = formatTranscriptForPrompt(
      currentSubtitleData.cues
    );

    // 构建系统提示（只包含角色设定）
    const systemPrompt = buildSystemPrompt();

    // 构建 user prompt（包含视频上下文 + 用户消息）
    const userPromptWithContext = buildUserPromptWithContext(
      currentSubtitleData.metadata.title,
      currentSubtitleData.metadata.channelName,
      transcriptText,
      buildChatPrompt(userMessage)
    );

    // 构建消息
    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      ...chatHistory.slice(-10), // 保留最近 10 条对话历史
      { role: 'user', content: userPromptWithContext }
    ];

    // 发送请求
    const response = await llmClient.chat(messages);

    // 更新对话历史
    chatHistory.push(
      { role: 'user', content: userMessage },
      { role: 'assistant', content: response }
    );

    // 显示回复
    addAssistantMessage(response);
  } catch (error) {
    removeTypingIndicator();
    const errorMessage = error instanceof Error ? error.message : 'Failed to get response';
    addSystemMessage(`Error: ${errorMessage}`);
  } finally {
    isWaitingForResponse = false;
    sendBtn.disabled = false;
  }
}

// ============ Quiz 功能 ============

generateQuizBtn?.addEventListener('click', handleGenerateQuiz);

async function handleGenerateQuiz() {
  if (!llmClient) {
    addSystemMessage('Please configure your API settings first (click the gear icon).');
    return;
  }
  if (!currentSubtitleData) {
    addSystemMessage('Please navigate to a YouTube video with subtitles first.');
    return;
  }
  if (isGeneratingQuiz) {
    return;
  }

  // 切换到 Quiz 模式
  currentMode = 'quiz';
  isGeneratingQuiz = true;
  quizQuestions = [];
  quizAnswers = new Map();

  // 显示生成中状态
  showQuizGenerating();

  try {
    // 使用全部字幕
    quizTranscriptSegment = currentSubtitleData.cues;

    // 调用 LLM 生成问题（传入历史问题以避免重复）
    const questions = await llmClient.generateQuestions(
      currentSubtitleData.metadata.title,
      currentSubtitleData.metadata.channelName,
      quizTranscriptSegment,
      previousQuestionTexts
    );

    quizQuestions = questions;

    // 将新问题添加到历史记录中
    questions.forEach(q => {
      previousQuestionTexts.push(q.text);
    });

    // 初始化答案状态
    questions.forEach(q => {
      quizAnswers.set(q.id, {
        questionId: q.id,
        userAnswer: '',
        attemptCount: 0
      });
    });

    // 显示 Quiz UI
    renderQuizUI();
  } catch (error) {
    console.error('Failed to generate quiz:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to generate quiz';
    showQuizError(errorMessage);
  } finally {
    isGeneratingQuiz = false;
  }
}

function showQuizGenerating() {
  if (!chatMessages) return;

  chatMessages.innerHTML = `
    <div class="quiz-container">
      <div class="quiz-header">
        <h3>Comprehension Quiz</h3>
        <button class="btn-back" id="backToChatBtn">← Back to Chat</button>
      </div>
      <div class="loading-message">
        <div class="spinner"></div>
        <p>Generating quiz questions...</p>
        <p style="font-size: 12px; color: #999; margin-top: 8px;">Analyzing transcript to create comprehension questions</p>
      </div>
    </div>
  `;

  // 绑定返回按钮
  document.getElementById('backToChatBtn')?.addEventListener('click', backToChat);
}

function showQuizError(message: string) {
  if (!chatMessages) return;

  chatMessages.innerHTML = `
    <div class="quiz-container">
      <div class="quiz-header">
        <h3>Comprehension Quiz</h3>
        <button class="btn-back" id="backToChatBtn">← Back to Chat</button>
      </div>
      <div class="error-message">
        <p class="status error">Failed to generate quiz</p>
        <p>${escapeHtml(message)}</p>
        <button class="btn btn-primary" id="retryQuizBtn" style="margin-top: 12px;">Try Again</button>
      </div>
    </div>
  `;

  document.getElementById('backToChatBtn')?.addEventListener('click', backToChat);
  document.getElementById('retryQuizBtn')?.addEventListener('click', handleGenerateQuiz);
}

function renderQuizUI() {
  if (!chatMessages || quizQuestions.length === 0) return;

  const questionsHtml = quizQuestions.map(question => {
    const answer = quizAnswers.get(question.id);
    const typeLabel = getQuestionTypeLabel(question.type);
    // 显示时间范围
    const timestampDisplay = question.timestamp_end && question.timestamp_end !== question.timestamp_start
      ? `${question.timestamp_start} - ${question.timestamp_end}`
      : question.timestamp_start;

    return `
      <div class="quiz-card" data-question-id="${question.id}">
        <div class="quiz-card-header">
          <span class="quiz-type quiz-type-${question.type}">${typeLabel}</span>
          <span class="timestamp-link" data-timestamp="${question.timestamp_start}">
            ⏱ ${timestampDisplay}
          </span>
        </div>
        <p class="quiz-question">${escapeHtml(question.text)}</p>
        <div class="answer-section" id="answer-section-${question.id}">
          <textarea
            class="answer-input"
            id="answer-input-${question.id}"
            placeholder="Type your answer here..."
            rows="2"
          ></textarea>
          <button class="btn btn-primary submit-answer-btn" data-question-id="${question.id}">
            Submit Answer
          </button>
        </div>
        <div class="feedback-section hidden" id="feedback-section-${question.id}"></div>
        <div class="explanation-section hidden" id="explanation-section-${question.id}">
          ${question.explanation ? `
          <div class="explanation-content">
            <span class="explanation-icon">💡</span>
            <p>${escapeHtml(question.explanation)}</p>
          </div>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');

  chatMessages.innerHTML = `
    <div class="quiz-container">
      <div class="quiz-header">
        <h3>Comprehension Quiz</h3>
        <button class="btn-back" id="backToChatBtn">← Back to Chat</button>
      </div>
      <p class="quiz-intro">
        Answer these 3 questions based on the video content. Click the timestamp to jump to the relevant part.
      </p>
      <div class="quiz-questions">
        ${questionsHtml}
      </div>
    </div>
  `;

  // 绑定事件
  document.getElementById('backToChatBtn')?.addEventListener('click', backToChat);

  // 绑定时间戳点击
  document.querySelectorAll('.timestamp-link').forEach(el => {
    el.addEventListener('click', handleTimestampClick);
  });

  // 绑定提交按钮
  document.querySelectorAll('.submit-answer-btn').forEach(btn => {
    btn.addEventListener('click', handleSubmitAnswer);
  });
}

function getQuestionTypeLabel(type: string): string {
  switch (type) {
    case 'gist': return 'Main Idea';
    case 'detail': return 'Detail';
    case 'tone': return 'Tone/Attitude';
    default: return type;
  }
}

function backToChat() {
  currentMode = 'chat';
  if (currentSubtitleData) {
    showWelcomeMessage(currentSubtitleData);
  }
}

// ============ 时间戳跳转 ============

function handleTimestampClick(event: Event) {
  const target = event.currentTarget as HTMLElement;
  const timestamp = parseTimestamp(target.dataset.timestamp || '0:00');

  // 发送跳转消息到 content script
  chrome.runtime.sendMessage({
    type: 'SEEK_TO_TIMESTAMP',
    timestamp: timestamp
  }, (response) => {
    if (response?.success) {
      showNotification(`Jumped to ${target.dataset.timestamp}`);
    } else {
      console.error('Failed to seek:', response?.error);
    }
  });
}

// ============ 答案提交和评估 ============

async function handleSubmitAnswer(event: Event) {
  const btn = event.currentTarget as HTMLButtonElement;
  const questionId = parseInt(btn.dataset.questionId || '0');
  const question = quizQuestions.find(q => q.id === questionId);
  const answerState = quizAnswers.get(questionId);

  if (!question || !answerState || !llmClient) return;

  const inputEl = document.getElementById(`answer-input-${questionId}`) as HTMLTextAreaElement;
  const userAnswer = inputEl?.value.trim();

  if (!userAnswer) {
    showNotification('Please enter an answer');
    return;
  }

  // 更新状态
  answerState.userAnswer = userAnswer;
  answerState.attemptCount += 1;
  answerState.isSubmitting = true;

  // 显示加载状态
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner"></span> Checking...';

  try {
    // 获取相关字幕片段 - 使用问题的时间范围，并扩展前后各 10 秒以提供上下文
    const startSeconds = parseTimestamp(question.timestamp_start);
    const endSeconds = parseTimestamp(question.timestamp_end || question.timestamp_start);
    const relevantCues = getSubtitleSegment(
      quizTranscriptSegment,
      Math.max(0, startSeconds - 10),  // 向前扩展 10 秒
      endSeconds + 10                   // 向后扩展 10 秒
    );
    // 包含时间戳以便 LLM 更好地理解上下文
    const relevantTranscript = formatTranscriptForPrompt(relevantCues, true);

    // 调用 LLM 评估答案
    const evaluation = await llmClient.evaluateAnswer(
      question.text,
      userAnswer,
      relevantTranscript,
      answerState.attemptCount
    );

    answerState.evaluation = evaluation;

    // 显示反馈，同时传递相关字幕以便在显示正确答案时展示
    showAnswerFeedback(questionId, evaluation, relevantCues);

  } catch (error) {
    console.error('Failed to evaluate answer:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to check answer';
    showAnswerError(questionId, errorMessage);
  } finally {
    answerState.isSubmitting = false;
    btn.disabled = false;
    btn.textContent = 'Submit Answer';
  }
}

function showAnswerFeedback(questionId: number, evaluation: AnswerEvaluation, relevantCues?: SubtitleCue[]) {
  const feedbackSection = document.getElementById(`feedback-section-${questionId}`);
  const answerSection = document.getElementById(`answer-section-${questionId}`);

  if (!feedbackSection) return;

  const feedbackClass = evaluation.is_correct ? 'feedback-correct' : 'feedback-incorrect';
  const icon = evaluation.is_correct ? '✓' : '✗';

  let feedbackHtml = `
    <div class="feedback ${feedbackClass}">
      <span class="feedback-icon">${icon}</span>
      <div class="feedback-content">
        <p class="feedback-text">${escapeHtml(evaluation.feedback)}</p>
  `;

  if (evaluation.hint && !evaluation.is_correct) {
    feedbackHtml += `
        <p class="feedback-hint">
          <strong>Hint:</strong> ${escapeHtml(evaluation.hint)}
        </p>
    `;
  }

  if (evaluation.correct_answer) {
    feedbackHtml += `
        <p class="feedback-answer">
          <strong>Correct answer:</strong> ${escapeHtml(evaluation.correct_answer)}
        </p>
    `;

    // 显示相关字幕片段
    if (relevantCues && relevantCues.length > 0) {
      const subtitleHtml = relevantCues.map(cue => {
        const timestamp = formatTimestamp(cue.start);
        return `<span class="transcript-timestamp">[${timestamp}]</span> ${escapeHtml(cue.text)}`;
      }).join('<br>');

      feedbackHtml += `
        <div class="feedback-transcript">
          <p class="transcript-label"><strong>📜 Relevant transcript:</strong></p>
          <div class="transcript-content">${subtitleHtml}</div>
        </div>
      `;
    }
  }

  feedbackHtml += `
      </div>
    </div>
  `;

  feedbackSection.innerHTML = feedbackHtml;
  feedbackSection.classList.remove('hidden');

  // 如果答案正确或已显示正确答案，隐藏输入区域并显示解释
  if (evaluation.is_correct || evaluation.correct_answer) {
    answerSection?.classList.add('hidden');
    // 显示 explanation
    const explanationSection = document.getElementById(`explanation-section-${questionId}`);
    if (explanationSection) {
      explanationSection.classList.remove('hidden');
    }
  }

  // 检查是否所有问题都已完成，显示"再来 3 个问题"按钮
  if (checkAllQuestionsCompleted()) {
    showMoreQuestionsButton();
  }
}

function showAnswerError(questionId: number, message: string) {
  const feedbackSection = document.getElementById(`feedback-section-${questionId}`);
  if (!feedbackSection) return;

  feedbackSection.innerHTML = `
    <div class="feedback feedback-error">
      <p>Error: ${escapeHtml(message)}</p>
      <p style="font-size: 12px;">Please try again.</p>
    </div>
  `;
  feedbackSection.classList.remove('hidden');
}

// ============ Quiz 完成检测 ============

/**
 * 检查所有问题是否已完成（答案正确或已显示正确答案）
 */
function checkAllQuestionsCompleted(): boolean {
  if (quizQuestions.length === 0) return false;

  for (const question of quizQuestions) {
    const answer = quizAnswers.get(question.id);
    if (!answer?.evaluation) return false;
    // 问题完成条件：答对了 或者 已经显示了正确答案
    if (!answer.evaluation.is_correct && !answer.evaluation.correct_answer) return false;
  }
  return true;
}

/**
 * 显示"再来 3 个问题"按钮
 */
function showMoreQuestionsButton() {
  const quizContainer = document.querySelector('.quiz-container');
  if (!quizContainer || document.getElementById('moreQuestionsBtn')) return;

  const buttonSection = document.createElement('div');
  buttonSection.className = 'quiz-complete-section';
  buttonSection.innerHTML = `
    <p class="quiz-complete-message">Great job! You've completed all questions.</p>
    <button id="moreQuestionsBtn" class="btn btn-primary">
      Next 3 Questions
    </button>
  `;
  quizContainer.appendChild(buttonSection);

  document.getElementById('moreQuestionsBtn')?.addEventListener('click', handleGenerateQuiz);
}

extractVocabBtn?.addEventListener('click', handleExtractVocab);

async function handleExtractVocab() {
  if (!llmClient) {
    addSystemMessage('Please configure your API settings first (click the gear icon).');
    return;
  }
  if (!currentSubtitleData) {
    addSystemMessage('Please navigate to a YouTube video with subtitles first.');
    return;
  }
  if (isExtractingVocab) {
    return;
  }

  // 切换到 Vocab 模式
  currentMode = 'vocab';
  isExtractingVocab = true;
  vocabList = [];

  // 显示生成中状态
  showVocabGenerating();

  try {
    // 使用全部字幕
    const vocabTranscriptSegment = currentSubtitleData.cues;

    // 调用 LLM 提取词汇
    const items = await llmClient.extractVocab(
      currentSubtitleData.metadata.title,
      currentSubtitleData.metadata.channelName,
      vocabTranscriptSegment
    );

    vocabList = items;

    // 显示词汇 UI
    renderVocabUI();
  } catch (error) {
    console.error('Failed to extract vocabulary:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to extract vocabulary';
    showVocabError(errorMessage);
  } finally {
    isExtractingVocab = false;
  }
}

function showVocabGenerating() {
  if (!chatMessages) return;

  chatMessages.innerHTML = `
    <div class="vocab-container">
      <div class="vocab-header">
        <h3>Vocabulary Mining</h3>
        <button class="btn-back" id="backToChatFromVocabBtn">← Back to Chat</button>
      </div>
      <div class="loading-message">
        <div class="spinner"></div>
        <p>Extracting idiomatic expressions...</p>
        <p style="font-size: 12px; color: #999; margin-top: 8px;">Looking for phrasal verbs, collocations, and natural expressions</p>
      </div>
    </div>
  `;

  document.getElementById('backToChatFromVocabBtn')?.addEventListener('click', backToChat);
}

function showVocabError(message: string) {
  if (!chatMessages) return;

  chatMessages.innerHTML = `
    <div class="vocab-container">
      <div class="vocab-header">
        <h3>Vocabulary Mining</h3>
        <button class="btn-back" id="backToChatFromVocabBtn">← Back to Chat</button>
      </div>
      <div class="error-message">
        <p class="status error">Failed to extract vocabulary</p>
        <p>${escapeHtml(message)}</p>
        <button class="btn btn-primary" id="retryVocabBtn" style="margin-top: 12px;">Try Again</button>
      </div>
    </div>
  `;

  document.getElementById('backToChatFromVocabBtn')?.addEventListener('click', backToChat);
  document.getElementById('retryVocabBtn')?.addEventListener('click', handleExtractVocab);
}

function renderVocabUI() {
  if (!chatMessages || vocabList.length === 0) {
    showVocabError('No vocabulary items found in this segment.');
    return;
  }

  const vocabHtml = vocabList.map((item, index) => {
    // 显示时间范围
    const timestampDisplay = item.timestamp_end && item.timestamp_end !== item.timestamp
      ? `${item.timestamp} - ${item.timestamp_end}`
      : item.timestamp;

    return `
      <div class="vocab-card" data-index="${index}">
        <div class="vocab-card-header">
          <span class="vocab-expression">${escapeHtml(item.expression)}</span>
          <span class="timestamp-link" data-timestamp="${item.timestamp}">
            ⏱ ${timestampDisplay}
          </span>
        </div>
        <p class="vocab-definition">${escapeHtml(item.definition)}</p>
        <div class="vocab-context">
          <span class="context-label">Context:</span>
          <p class="context-sentence">"${escapeHtml(item.context_sentence)}"</p>
        </div>
        ${item.explanation ? `
        <div class="vocab-explanation">
          <div class="explanation-content">
            <span class="explanation-icon">💡</span>
            <p>${escapeHtml(item.explanation)}</p>
          </div>
        </div>
        ` : ''}
      </div>
    `;
  }).join('');

  chatMessages.innerHTML = `
    <div class="vocab-container">
      <div class="vocab-header">
        <h3>Vocabulary Mining</h3>
        <button class="btn-back" id="backToChatFromVocabBtn">← Back to Chat</button>
      </div>
      <p class="vocab-intro">
        Found ${vocabList.length} idiomatic expressions. Click the timestamp to hear them in context.
      </p>
      <div class="vocab-list">
        ${vocabHtml}
      </div>
      <div class="vocab-actions">
        <button class="btn btn-primary" id="generateClozeFromVocabBtn">
          Practice with Fill-in-the-blank
        </button>
      </div>
    </div>
  `;

  // 绑定事件
  document.getElementById('backToChatFromVocabBtn')?.addEventListener('click', backToChat);
  document.getElementById('generateClozeFromVocabBtn')?.addEventListener('click', handleGenerateCloze);

  // 绑定时间戳点击
  document.querySelectorAll('.vocab-container .timestamp-link').forEach(el => {
    el.addEventListener('click', handleTimestampClick);
  });
}

generateClozeBtn?.addEventListener('click', handleGenerateCloze);
viewSubtitlesBtn?.addEventListener('click', handleViewSubtitles);

async function handleGenerateCloze() {
  if (!llmClient) {
    addSystemMessage('Please configure your API settings first (click the gear icon).');
    return;
  }
  if (!currentSubtitleData) {
    addSystemMessage('Please navigate to a YouTube video with subtitles first.');
    return;
  }
  if (isGeneratingCloze) {
    return;
  }

  // 切换到 Cloze 模式
  currentMode = 'cloze';
  isGeneratingCloze = true;
  currentCloze = null;
  clozeAnswers = new Map();
  clozeSubmitted = false;

  // 显示生成中状态
  showClozeGenerating();

  try {
    // 使用全部字幕
    const clozeTranscriptSegment = currentSubtitleData.cues;

    // 调用 LLM 生成填空（传入历史记录避免重复）
    const cloze = await llmClient.generateCloze(
      currentSubtitleData.metadata.title,
      currentSubtitleData.metadata.channelName,
      clozeTranscriptSegment,
      previousClozeTexts
    );

    currentCloze = cloze;

    // 保存到历史记录（避免下次生成相同内容）
    if (cloze.original_text) {
      previousClozeTexts.push(cloze.original_text);
    }

    // 显示 Cloze UI
    renderClozeUI();
  } catch (error) {
    console.error('Failed to generate cloze:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to generate cloze test';
    showClozeError(errorMessage);
  } finally {
    isGeneratingCloze = false;
  }
}

function showClozeGenerating() {
  if (!chatMessages) return;

  chatMessages.innerHTML = `
    <div class="cloze-container">
      <div class="cloze-header">
        <h3>Fill-in-the-blank</h3>
        <button class="btn-back" id="backToChatFromClozeBtn">← Back to Chat</button>
      </div>
      <div class="loading-message">
        <div class="spinner"></div>
        <p>Creating fill-in-the-blank exercise...</p>
        <p style="font-size: 12px; color: #999; margin-top: 8px;">Selecting key words to test your understanding</p>
      </div>
    </div>
  `;

  document.getElementById('backToChatFromClozeBtn')?.addEventListener('click', backToChat);
}

function showClozeError(message: string) {
  if (!chatMessages) return;

  chatMessages.innerHTML = `
    <div class="cloze-container">
      <div class="cloze-header">
        <h3>Fill-in-the-blank</h3>
        <button class="btn-back" id="backToChatFromClozeBtn">← Back to Chat</button>
      </div>
      <div class="error-message">
        <p class="status error">Failed to generate exercise</p>
        <p>${escapeHtml(message)}</p>
        <button class="btn btn-primary" id="retryClozeBtn" style="margin-top: 12px;">Try Again</button>
      </div>
    </div>
  `;

  document.getElementById('backToChatFromClozeBtn')?.addEventListener('click', backToChat);
  document.getElementById('retryClozeBtn')?.addEventListener('click', handleGenerateCloze);
}

function renderClozeUI() {
  if (!chatMessages || !currentCloze) {
    showClozeError('Failed to generate cloze test.');
    return;
  }

  // 显示时间范围
  const timestampDisplay = currentCloze.timestamp_end && currentCloze.timestamp_end !== currentCloze.timestamp_start
    ? `${currentCloze.timestamp_start} - ${currentCloze.timestamp_end}`
    : currentCloze.timestamp_start;

  // 将 cloze_text 转换为带输入框的 HTML
  let clozeHtml = escapeHtml(currentCloze.cloze_text);

  // 替换 (1)____, (2)____ 等为输入框
  currentCloze.blanks.forEach((_, index) => {
    const blankPattern = new RegExp(`\\(${index + 1}\\)_+`, 'g');
    clozeHtml = clozeHtml.replace(
      blankPattern,
      `<input type="text" class="cloze-input" data-index="${index}" placeholder="${index + 1}" />`
    );
  });

  chatMessages.innerHTML = `
    <div class="cloze-container">
      <div class="cloze-header">
        <h3>Fill-in-the-blank</h3>
        <button class="btn-back" id="backToChatFromClozeBtn">← Back to Chat</button>
      </div>
      <p class="cloze-intro">
        Fill in the missing words based on what you heard.
        <span class="timestamp-link" data-timestamp="${currentCloze.timestamp_start}">
          ⏱ ${timestampDisplay}
        </span>
      </p>
      <div class="cloze-text">
        ${clozeHtml}
      </div>
      <div class="cloze-actions">
        <button class="btn btn-primary" id="checkClozeBtn">Check Answers</button>
        <button class="btn btn-secondary" id="showAnswersBtn">Show Answers</button>
      </div>
      <div class="cloze-feedback hidden" id="clozeFeedback"></div>
      <div class="cloze-explanation hidden" id="clozeExplanation">
        ${currentCloze.explanation ? `
        <div class="explanation-content">
          <span class="explanation-icon">💡</span>
          <p>${escapeHtml(currentCloze.explanation)}</p>
        </div>
        ` : ''}
      </div>
    </div>
  `;

  // 绑定事件
  document.getElementById('backToChatFromClozeBtn')?.addEventListener('click', backToChat);
  document.getElementById('checkClozeBtn')?.addEventListener('click', handleCheckCloze);
  document.getElementById('showAnswersBtn')?.addEventListener('click', handleShowClozeAnswers);

  // 绑定时间戳点击
  document.querySelectorAll('.cloze-container .timestamp-link').forEach(el => {
    el.addEventListener('click', handleTimestampClick);
  });

  // 绑定输入框事件
  document.querySelectorAll('.cloze-input').forEach(input => {
    input.addEventListener('input', handleClozeInput);
  });
}

function handleClozeInput(event: Event) {
  const input = event.target as HTMLInputElement;
  const index = parseInt(input.dataset.index || '0');
  clozeAnswers.set(index, input.value.trim());
}

function handleCheckCloze() {
  if (!currentCloze) return;

  const feedbackEl = document.getElementById('clozeFeedback');
  if (!feedbackEl) return;

  let correctCount = 0;
  const results: { index: number; correct: boolean; userAnswer: string; correctAnswer: string }[] = [];

  currentCloze.blanks.forEach((correctAnswer, index) => {
    const userAnswer = clozeAnswers.get(index) || '';
    const isCorrect = userAnswer.toLowerCase().trim() === correctAnswer.toLowerCase().trim();
    if (isCorrect) correctCount++;
    results.push({ index, correct: isCorrect, userAnswer, correctAnswer });
  });

  // 更新输入框样式
  document.querySelectorAll('.cloze-input').forEach(input => {
    const inputEl = input as HTMLInputElement;
    const index = parseInt(inputEl.dataset.index || '0');
    const result = results.find(r => r.index === index);
    if (result) {
      inputEl.classList.remove('correct', 'incorrect');
      inputEl.classList.add(result.correct ? 'correct' : 'incorrect');
    }
  });

  // 显示反馈
  const totalBlanks = currentCloze.blanks.length;
  const percentage = Math.round((correctCount / totalBlanks) * 100);

  let feedbackHtml = `
    <div class="cloze-result ${correctCount === totalBlanks ? 'perfect' : ''}">
      <p class="score">Score: ${correctCount}/${totalBlanks} (${percentage}%)</p>
  `;

  if (correctCount === totalBlanks) {
    feedbackHtml += `<p class="message">Excellent! You got all of them right!</p>`;
    // 显示 explanation
    const explanationEl = document.getElementById('clozeExplanation');
    if (explanationEl) {
      explanationEl.classList.remove('hidden');
    }
  } else {
    const incorrectResults = results.filter(r => !r.correct);
    feedbackHtml += `
      <p class="message">Keep practicing! Here are the ones you missed:</p>
      <ul class="missed-list">
        ${incorrectResults.map(r => `
          <li>
            <span class="blank-num">(${r.index + 1})</span>
            Your answer: "<span class="user-answer">${escapeHtml(r.userAnswer || '(empty)')}</span>"
            → Correct: "<span class="correct-answer">${escapeHtml(r.correctAnswer)}</span>"
          </li>
        `).join('')}
      </ul>
    `;
  }

  feedbackHtml += `</div>`;

  feedbackEl.innerHTML = feedbackHtml;
  feedbackEl.classList.remove('hidden');

  clozeSubmitted = true;
}

function handleShowClozeAnswers() {
  if (!currentCloze) return;

  // 填入所有正确答案
  document.querySelectorAll('.cloze-input').forEach(input => {
    const inputEl = input as HTMLInputElement;
    const index = parseInt(inputEl.dataset.index || '0');
    const correctAnswer = currentCloze!.blanks[index];
    inputEl.value = correctAnswer;
    inputEl.classList.remove('incorrect');
    inputEl.classList.add('correct');
    inputEl.disabled = true;
  });

  // 显示原文
  const feedbackEl = document.getElementById('clozeFeedback');
  if (feedbackEl) {
    feedbackEl.innerHTML = `
      <div class="cloze-result">
        <p class="message">Here are the correct answers. Try listening again and then attempt another exercise!</p>
        <div class="original-text">
          <strong>Original text:</strong>
          <p>${escapeHtml(currentCloze.original_text)}</p>
        </div>
        <button class="btn btn-primary" id="newClozeBtn" style="margin-top: 12px;">Generate New Exercise</button>
      </div>
    `;
    feedbackEl.classList.remove('hidden');

    document.getElementById('newClozeBtn')?.addEventListener('click', handleGenerateCloze);
  }

  // 显示 explanation
  const explanationEl = document.getElementById('clozeExplanation');
  if (explanationEl) {
    explanationEl.classList.remove('hidden');
  }

  clozeSubmitted = true;
}

// ============ Subtitles View 功能 ============

function handleViewSubtitles() {
  if (!currentSubtitleData) {
    addSystemMessage('Please navigate to a YouTube video with subtitles first.');
    return;
  }

  currentMode = 'subtitles';
  renderSubtitlesView();
}

function renderSubtitlesView() {
  if (!chatMessages || !currentSubtitleData) return;

  const cues = currentSubtitleData.cues;

  const subtitlesHtml = cues.map(cue => {
    const timestamp = formatTimestamp(cue.start);
    return `
      <div class="subtitle-line">
        <span class="timestamp-link" data-timestamp="${cue.start}">${timestamp}</span>
        <span class="subtitle-text">${escapeHtml(cue.text)}</span>
      </div>
    `;
  }).join('');

  chatMessages.innerHTML = `
    <div class="subtitles-container">
      <div class="subtitles-header">
        <h3>All Subtitles</h3>
        <button class="btn-back" id="backToChatFromSubsBtn">← Back to Chat</button>
      </div>
      <div class="subtitles-info">
        <p>${cues.length} subtitle lines</p>
      </div>
      <div class="subtitles-list">
        ${subtitlesHtml}
      </div>
    </div>
  `;

  // 绑定返回按钮
  document.getElementById('backToChatFromSubsBtn')?.addEventListener('click', backToChat);

  // 绑定时间戳点击
  document.querySelectorAll('.subtitles-container .timestamp-link').forEach(el => {
    el.addEventListener('click', handleTimestampClick);
  });
}

// ============ 工具函数 ============

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

function formatTimestamp(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

function parseTimestamp(mmss: string): number {
  const parts = mmss.split(':');
  if (parts.length === 2) {
    return parseInt(parts[0]) * 60 + parseInt(parts[1]);
  } else if (parts.length === 3) {
    // HH:MM:SS 格式
    return parseInt(parts[0]) * 3600 + parseInt(parts[1]) * 60 + parseInt(parts[2]);
  }
  return 0;
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function formatMessageContent(content: string): string {
  // 基本的 Markdown 转换
  let html = escapeHtml(content);

  // 粗体 **text**
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

  // 斜体 *text*
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');

  // 代码 `code`
  html = html.replace(/`([^`]+)`/g, '<code style="background:#f0f0f0;padding:2px 4px;border-radius:3px;">$1</code>');

  // 换行
  html = html.replace(/\n/g, '<br>');

  return html;
}

function scrollToBottom() {
  if (chatMessages) {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function showNotification(message: string) {
  const notification = document.createElement('div');
  notification.className = 'notification';
  notification.textContent = message;
  document.body.appendChild(notification);

  setTimeout(() => {
    notification.remove();
  }, 3000);
}

// Export empty object for module compatibility
export {};
