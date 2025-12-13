/**
 * Side Panel Script for YouTube AI English Coach
 * 负责：
 * 1. 显示视频信息和字幕
 * 2. 管理 LLM 配置
 * 3. 处理用户交互（聊天、测验、词汇）
 *
 * 注意：Side Panel 是持久化的，可以存储状态
 */

import type { SubtitleData } from '../types/youtube';

console.log('YouTube AI English Coach: Side panel loaded');

// 全局状态：当前视频的字幕数据
let currentSubtitleData: SubtitleData | null = null;

// DOM Elements
const settingsBtn = document.getElementById('settingsBtn') as HTMLButtonElement;
const settingsModal = document.getElementById('settingsModal') as HTMLDivElement;
const closeSettingsBtn = document.getElementById('closeSettingsBtn') as HTMLButtonElement;
const saveConfigBtn = document.getElementById('saveConfigBtn') as HTMLButtonElement;
const cancelConfigBtn = document.getElementById('cancelConfigBtn') as HTMLButtonElement;
const toggleApiKeyBtn = document.getElementById('toggleApiKeyBtn') as HTMLButtonElement;

const baseUrlInput = document.getElementById('baseUrlInput') as HTMLInputElement;
const apiKeyInput = document.getElementById('apiKeyInput') as HTMLInputElement;
const modelSelect = document.getElementById('modelSelect') as HTMLSelectElement;

const videoInfoContent = document.getElementById('videoInfoContent') as HTMLDivElement;
const contentArea = document.getElementById('contentArea') as HTMLDivElement;
const userInput = document.getElementById('userInput') as HTMLTextAreaElement;
const sendBtn = document.getElementById('sendBtn') as HTMLButtonElement;
const generateQuizBtn = document.getElementById('generateQuizBtn') as HTMLButtonElement;

// Settings Modal handlers
settingsBtn?.addEventListener('click', () => {
  settingsModal?.classList.remove('hidden');
  loadConfig();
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
  const config = {
    baseURL: baseUrlInput?.value || 'https://api.openai.com/v1',
    apiKey: apiKeyInput?.value || '',
    model: modelSelect?.value || 'gpt-4o-mini'
  };

  // Save to chrome.storage.local
  await chrome.storage.local.set({ llmConfig: config });
  console.log('Configuration saved');

  settingsModal?.classList.add('hidden');
  showNotification('Configuration saved successfully!');
});

// Load configuration from storage
async function loadConfig() {
  const result = await chrome.storage.local.get('llmConfig');
  if (result.llmConfig) {
    const config = result.llmConfig as { baseURL?: string; apiKey?: string; model?: string };
    if (baseUrlInput) baseUrlInput.value = config.baseURL || '';
    if (apiKeyInput) apiKeyInput.value = config.apiKey || '';
    if (modelSelect) modelSelect.value = config.model || 'gpt-4o-mini';
  }
}

// Show notification
function showNotification(message: string) {
  const notification = document.createElement('div');
  notification.className = 'notification';
  notification.textContent = message;
  document.body.appendChild(notification);

  setTimeout(() => {
    notification.remove();
  }, 3000);
}

// Listen for messages from background/content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Side panel received message:', message.type);

  if (message.type === 'VIDEO_CHANGED') {
    // 视频正在切换，显示加载状态
    currentSubtitleData = null;
    showLoadingState(message.videoId);
    sendResponse({ success: true });
  }

  if (message.type === 'SUBTITLE_DATA_READY') {
    // 接收到字幕数据
    currentSubtitleData = message.data;
    if (currentSubtitleData) {
      displaySubtitleData(currentSubtitleData);
    }
    sendResponse({ success: true });
  }

  if (message.type === 'SUBTITLE_EXTRACTION_FAILED') {
    // 字幕提取失败
    displayError(message.error);
    sendResponse({ success: true });
  }

  return true;
});

/**
 * 显示加载状态（视频切换时）
 */
function showLoadingState(videoId: string | null) {
  // 更新视频信息区域显示加载状态
  if (videoInfoContent) {
    videoInfoContent.innerHTML = `
      <div class="video-meta">
        <p class="status loading">Loading new video...</p>
        ${videoId ? `<p class="video-id">Video ID: ${videoId}</p>` : ''}
      </div>
    `;
  }

  // 淡出旧内容，显示加载动画
  if (contentArea) {
    contentArea.classList.add('fade-out');
    setTimeout(() => {
      contentArea.innerHTML = `
        <div class="loading-message">
          <div class="spinner"></div>
          <p>Extracting subtitles...</p>
        </div>
      `;
      contentArea.classList.remove('fade-out');
      contentArea.classList.add('fade-in');
      // 动画结束后移除 fade-in 类
      setTimeout(() => contentArea.classList.remove('fade-in'), 300);
    }, 200);
  }
}

/**
 * 显示字幕数据（视频信息 + 字幕预览）
 */
function displaySubtitleData(data: SubtitleData) {
  // 更新视频信息区域
  if (videoInfoContent) {
    const trackType = data.track.isAutoGenerated ? 'Auto-generated' : 'Manual';
    const duration = data.metadata.duration
      ? formatDuration(data.metadata.duration)
      : 'Unknown';

    videoInfoContent.innerHTML = `
      <div class="video-meta">
        <p><strong>Title:</strong> ${escapeHtml(data.metadata.title)}</p>
        <p><strong>Channel:</strong> ${escapeHtml(data.metadata.channelName)}</p>
        <p><strong>Duration:</strong> ${duration}</p>
        <p><strong>Subtitles:</strong> ${trackType} (${data.track.languageCode})</p>
        <p class="status success">Subtitles loaded (${data.cues.length} segments)</p>
      </div>
    `;
  }

  // 在内容区显示欢迎消息（带淡入效果）
  if (contentArea) {
    contentArea.classList.add('fade-out');
    setTimeout(() => {
      contentArea.innerHTML = `
        <div class="message ai-message">
          <p>Hi! I've loaded the subtitles for "<strong>${escapeHtml(data.metadata.title)}</strong>".</p>
          <p>I found ${data.cues.length} subtitle segments. Here's what you can do:</p>
          <ul>
            <li>Click <strong>"Generate Quiz"</strong> to test your comprehension</li>
            <li>Ask me questions about the video content</li>
            <li>Request vocabulary extraction (coming soon)</li>
          </ul>
          <p class="subtitle-preview">First few lines:</p>
          <div class="subtitle-text">
            ${formatSubtitlePreview(data.cues.slice(0, 5))}
          </div>
        </div>
      `;
      contentArea.classList.remove('fade-out');
      contentArea.classList.add('fade-in');
      // 动画结束后移除 fade-in 类
      setTimeout(() => contentArea.classList.remove('fade-in'), 300);
    }, 200);
  }

  console.log('Subtitle data displayed:', {
    title: data.metadata.title,
    cueCount: data.cues.length
  });
}

/**
 * 显示错误信息
 */
function displayError(error: string) {
  if (videoInfoContent) {
    videoInfoContent.innerHTML = `
      <div class="error-message">
        <p class="status error">✗ Failed to load subtitles</p>
        <p>${escapeHtml(error)}</p>
        <p class="hint">Make sure the video has English subtitles available.</p>
      </div>
    `;
  }
}

/**
 * 格式化视频时长（秒 -> HH:MM:SS 或 MM:SS）
 */
function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

/**
 * 格式化字幕预览
 */
function formatSubtitlePreview(cues: any[]): string {
  return cues
    .map(cue => {
      const timestamp = formatTimestamp(cue.start);
      return `<div class="subtitle-line">[${timestamp}] ${escapeHtml(cue.text)}</div>`;
    })
    .join('');
}

/**
 * 格式化时间戳（秒 -> MM:SS）
 */
function formatTimestamp(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

/**
 * HTML 转义（防止 XSS）
 */
function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Update video info display (legacy, kept for compatibility)
function updateVideoInfo(videoId: string) {
  if (videoInfoContent) {
    videoInfoContent.innerHTML = `
      <p><strong>Video ID:</strong> ${videoId}</p>
      <p class="status">Analyzing video...</p>
    `;
  }
}

// Send button handler
sendBtn?.addEventListener('click', () => {
  const message = userInput?.value.trim();
  if (message) {
    console.log('User message:', message);
    // TODO: Send to LLM API
    userInput.value = '';
  }
});

// Generate Quiz button handler
generateQuizBtn?.addEventListener('click', () => {
  console.log('Generate quiz clicked');
  // TODO: Generate comprehension questions
  showNotification('Quiz generation coming soon!');
});

// Initialize: Load config on startup
loadConfig();

// Export empty object for module compatibility
export {};
