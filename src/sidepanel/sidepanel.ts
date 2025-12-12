// Side Panel Script for YouTube AI English Coach
console.log('YouTube AI English Coach: Side panel loaded');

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

  if (message.type === 'VIDEO_DETECTED') {
    updateVideoInfo(message.videoId);
    sendResponse({ success: true });
  }

  return true;
});

// Update video info display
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
