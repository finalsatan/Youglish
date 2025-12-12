// Background Service Worker for YouTube AI English Coach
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

  // Route messages between content script and side panel
  if (message.type === 'SUBTITLE_DATA') {
    // Forward subtitle data from content script to side panel
    // Side panel will handle this through chrome.runtime.sendMessage
    sendResponse({ success: true });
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
