// Background service worker for Chrome extension
chrome.runtime.onInstalled.addListener(() => {
  console.log('Phishing Detector extension installed');
  
  // Initialize storage
  chrome.storage.local.set({
    scanHistory: [],
    settings: {
      autoScan: true,
      showWarnings: true
    },
    stats: {
      safe: 0,
      phishing: 0,
      total: 0
    }
  });
});

// Listen for tab updates
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    checkAutoScan(tab);
  }
});

// Listen for navigation
chrome.webNavigation.onCompleted.addListener((details) => {
  if (details.frameId === 0) { // Main frame only
    chrome.tabs.get(details.tabId, checkAutoScan);
  }
});

// Check if auto-scan should run
async function checkAutoScan(tab) {
  const data = await chrome.storage.local.get(['settings']);
  const settings = data.settings || {};
  
  if (settings.autoScan && tab.url && tab.url.startsWith('http')) {
    // Send message to content script to scan
    chrome.tabs.sendMessage(tab.id, {
      action: 'scanPage',
      url: tab.url
    }).catch(() => {
      // Content script might not be ready
      console.log('Content script not ready');
    });
  }
}

// Handle messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'scanResult') {
    handleScanResult(request.result, sender.tab);
  }
  if (request.action === 'showWarning') {
    showWarningPage(sender.tab, request.url, request.result);
  }
  return true;
});

// Handle scan results
async function handleScanResult(result, tab) {
  // Store result
  const data = await chrome.storage.local.get(['scanHistory', 'stats']);
  let scanHistory = data.scanHistory || [];
  let stats = data.stats || { safe: 0, phishing: 0, total: 0 };
  
  const scanData = {
    url: result.url,
    isPhishing: result.is_phishing,
    probability: result.phishing_probability,
    verdict: result.verdict,
    timestamp: new Date().toISOString()
  };
  
  scanHistory.unshift(scanData);
  if (scanHistory.length > 100) scanHistory.pop();
  
  // Update stats
  stats.total++;
  if (result.is_phishing) {
    stats.phishing++;
  } else {
    stats.safe++;
  }
  
  // Save to storage
  await chrome.storage.local.set({ scanHistory, stats });
  
  // Update extension badge
  updateBadge(result.is_phishing, tab.id);
}

// Update extension badge
function updateBadge(isPhishing, tabId) {
  if (isPhishing) {
    chrome.action.setBadgeText({ text: '!', tabId });
    chrome.action.setBadgeBackgroundColor({ color: '#d9534f', tabId });
  } else {
    chrome.action.setBadgeText({ text: '', tabId });
  }
}

// Show warning page for phishing sites
async function showWarningPage(tab, url, result) {
  const data = await chrome.storage.local.get(['settings']);
  const settings = data.settings || {};
  
  if (settings.showWarnings && result.is_phishing) {
    // Create warning page URL
    const warningUrl = chrome.runtime.getURL('warning.html') + 
      `?url=${encodeURIComponent(url)}` +
      `&probability=${encodeURIComponent(result.phishing_probability)}`;
    
    // Update tab to warning page
    chrome.tabs.update(tab.id, { url: warningUrl });
  }
}

// Listen for notification clicks
chrome.notifications.onClicked.addListener((notificationId) => {
  chrome.tabs.create({ url: 'popup.html' });
});

chrome.notifications.onButtonClicked.addListener((notificationId, buttonIndex) => {
  if (buttonIndex === 0) {
    chrome.tabs.create({ url: 'popup.html' });
  }
});