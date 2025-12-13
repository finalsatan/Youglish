/**
 * Background Service Worker for YouTube AI English Coach
 * 负责：
 * 1. 管理扩展图标点击事件
 * 2. 路由 Content Script 和 Side Panel 之间的消息
 * 3. 处理扩展安装/更新事件
 *
 * 注意：MV3 Service Worker 可能随时被终止，不应存储长期状态
 */

console.log('YouTube AI English Coach: Background service worker loaded');

// Listen for extension icon clicks
chrome.action.onClicked.addListener((tab) => {
  if (tab.id) {
    // Open side panel when extension icon is clicked
    chrome.sidePanel.open({ tabId: tab.id });
  }
});

// Message handler for communication between content script and side panel
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Background received message:', message.type);

  // 处理从 Content Script 来的消息
  if (message.type === 'SUBTITLE_DATA_READY') {
    // 字幕数据提取成功，转发到所有侧边栏
    console.log('Subtitle data ready, forwarding to side panels');
    // 注意：由于 Side Panel 会监听 chrome.runtime.onMessage，消息会自动到达
    sendResponse({ success: true });
  }

  if (message.type === 'SUBTITLE_EXTRACTION_FAILED') {
    // 字幕提取失败
    console.warn('Subtitle extraction failed:', message.error);
    sendResponse({ success: true });
  }

  // 处理从 Side Panel 来的消息（如跳转时间戳）
  if (message.type === 'SEEK_TO_TIMESTAMP') {
    // Side Panel 发送的消息没有 sender.tab，需要获取当前活动 tab
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs[0];
      if (activeTab?.id) {
        chrome.tabs.sendMessage(activeTab.id, message, (response) => {
          sendResponse(response || { success: false, error: 'No response from content script' });
        });
      } else {
        sendResponse({ success: false, error: 'No active tab found' });
      }
    });
    return true; // 异步响应
  }

  return true; // Keep message channel open for async response
});

// Extension installed/updated handler
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('YouTube AI English Coach installed');
  } else if (details.reason === 'update') {
    console.log('YouTube AI English Coach updated');
  }
});
