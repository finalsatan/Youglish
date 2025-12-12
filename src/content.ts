// Content Script for YouTube pages
console.log('YouTube AI English Coach: Content script loaded on YouTube page');

// Check if we're on a video page
function isVideoPage(): boolean {
  return window.location.pathname === '/watch';
}

// Extract video ID from URL
function getVideoId(): string | null {
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get('v');
}

// Initialize when on video page
if (isVideoPage()) {
  const videoId = getVideoId();
  console.log('YouTube video detected:', videoId);

  // TODO: Extract subtitles and video metadata
  // TODO: Send data to background script

  // Placeholder: Send initial message to background
  chrome.runtime.sendMessage({
    type: 'VIDEO_DETECTED',
    videoId: videoId,
    timestamp: Date.now()
  });
}

// Listen for URL changes (YouTube is a Single Page Application)
let lastUrl = location.href;
new MutationObserver(() => {
  const url = location.href;
  if (url !== lastUrl) {
    lastUrl = url;
    if (isVideoPage()) {
      const videoId = getVideoId();
      console.log('Navigated to new video:', videoId);

      chrome.runtime.sendMessage({
        type: 'VIDEO_DETECTED',
        videoId: videoId,
        timestamp: Date.now()
      });
    }
  }
}).observe(document, { subtree: true, childList: true });

// Listen for messages from background or side panel
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Content script received message:', message.type);

  if (message.type === 'SEEK_TO_TIMESTAMP') {
    // Jump to specific timestamp in video
    const video = document.querySelector<HTMLVideoElement>('video');
    if (video && message.timestamp) {
      video.currentTime = message.timestamp;
      sendResponse({ success: true });
    } else {
      sendResponse({ success: false, error: 'Video element not found' });
    }
  }

  return true;
});

// Export empty object for module compatibility
export {};
