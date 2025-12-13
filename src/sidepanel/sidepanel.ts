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
import type { LLMConfig, ChatMessage, UIMessage } from '../types/llm';
import { DEFAULT_LLM_CONFIG } from '../types/llm';
import { LLMClient, createLLMClient } from '../utils/llm-client';
import { saveConfig, getConfig, isConfigured } from '../utils/config-manager';
import {
  buildSystemPrompt,
  buildChatPrompt,
  formatTranscriptForPrompt,
  NO_TRANSCRIPT_PROMPT
} from '../utils/prompt-templates';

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
const modelSelect = document.getElementById('modelSelect') as HTMLSelectElement;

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
    model: modelSelect?.value || DEFAULT_LLM_CONFIG.model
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
    model: modelSelect?.value || DEFAULT_LLM_CONFIG.model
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
  if (modelSelect) modelSelect.value = config.model;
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

  const previewCues = data.cues.slice(0, 3);

  chatMessages.innerHTML = `
    <div class="chat-message assistant">
      <p>Hi! I've loaded the subtitles for "<strong>${escapeHtml(data.metadata.title)}</strong>".</p>
      <p style="margin-top: 8px;">I found ${data.cues.length} subtitle segments. Here's what you can do:</p>
      <ul style="margin: 8px 0; padding-left: 20px;">
        <li><strong>Quiz</strong> - Test your comprehension</li>
        <li><strong>Vocab</strong> - Extract idiomatic expressions</li>
        <li><strong>Cloze</strong> - Fill-in-the-blank exercises</li>
        <li>Or just ask me questions about the content!</li>
      </ul>
      ${previewCues.length > 0 ? `
        <p style="margin-top: 12px; font-size: 12px; color: #666;">Preview:</p>
        <div style="background: #f5f5f5; padding: 8px; border-radius: 4px; font-size: 12px; margin-top: 4px;">
          ${previewCues.map(cue => `[${formatTimestamp(cue.start)}] ${escapeHtml(cue.text)}`).join('<br>')}
        </div>
      ` : ''}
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
    // 获取当前字幕片段（最多取 50 条用于上下文）
    const transcriptText = formatTranscriptForPrompt(
      currentSubtitleData.cues.slice(0, 50)
    );

    // 构建系统提示
    const systemPrompt = buildSystemPrompt(
      currentSubtitleData.metadata.title,
      currentSubtitleData.metadata.channelName,
      transcriptText
    );

    // 构建消息
    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      ...chatHistory.slice(-10), // 保留最近 10 条对话历史
      { role: 'user', content: buildChatPrompt(userMessage) }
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

// ============ 功能按钮 ============

generateQuizBtn?.addEventListener('click', () => {
  if (!llmClient) {
    addSystemMessage('Please configure your API settings first.');
    return;
  }
  if (!currentSubtitleData) {
    addSystemMessage('Please navigate to a YouTube video first.');
    return;
  }
  showNotification('Quiz generation coming in Milestone 4!');
});

extractVocabBtn?.addEventListener('click', () => {
  if (!llmClient) {
    addSystemMessage('Please configure your API settings first.');
    return;
  }
  if (!currentSubtitleData) {
    addSystemMessage('Please navigate to a YouTube video first.');
    return;
  }
  showNotification('Vocabulary extraction coming in Milestone 5!');
});

generateClozeBtn?.addEventListener('click', () => {
  if (!llmClient) {
    addSystemMessage('Please configure your API settings first.');
    return;
  }
  if (!currentSubtitleData) {
    addSystemMessage('Please navigate to a YouTube video first.');
    return;
  }
  showNotification('Cloze test coming in Milestone 5!');
});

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
