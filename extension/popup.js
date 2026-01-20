// DOM Elements
const currentUrlElement = document.getElementById('currentUrl');
const currentStatusElement = document.getElementById('currentStatus');
const urlInput = document.getElementById('urlInput');
const scanBtn = document.getElementById('scanBtn');
const resultsContainer = document.getElementById('resultsContainer');
const autoScanCheckbox = document.getElementById('autoScan');
const showWarningsCheckbox = document.getElementById('showWarnings');
const clearHistoryBtn = document.getElementById('clearHistory');
const safeCountElement = document.getElementById('safeCount');
const phishingCountElement = document.getElementById('phishingCount');
const totalScansElement = document.getElementById('totalScans');

// State
let scanHistory = [];
let settings = {
  autoScan: true,
  showWarnings: true
};

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
  await loadData();
  updateUI();
  scanBtn.addEventListener('click', handleScan);
  clearHistoryBtn.addEventListener('click', clearHistory);
  autoScanCheckbox.addEventListener('change', updateSettings);
  showWarningsCheckbox.addEventListener('change', updateSettings);
  
  // Load current tab info
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) {
      currentUrlElement.textContent = tabs[0].url || 'No URL';
      if (settings.autoScan) {
        scanUrl(tabs[0].url);
      }
    }
  });
});

// Load data from storage
async function loadData() {
  const data = await chrome.storage.local.get(['scanHistory', 'settings', 'stats']);
  scanHistory = data.scanHistory || [];
  settings = data.settings || settings;
  updateStats(data.stats || { safe: 0, phishing: 0, total: 0 });
  
  // Update checkboxes
  autoScanCheckbox.checked = settings.autoScan;
  showWarningsCheckbox.checked = settings.showWarnings;
}

// Save data to storage
async function saveData() {
  await chrome.storage.local.set({
    scanHistory,
    settings,
    stats: calculateStats()
  });
}

// Calculate statistics
function calculateStats() {
  const safe = scanHistory.filter(s => !s.isPhishing).length;
  const phishing = scanHistory.filter(s => s.isPhishing).length;
  return { safe, phishing, total: scanHistory.length };
}

// Update statistics display
function updateStats(stats) {
  safeCountElement.textContent = stats.safe;
  phishingCountElement.textContent = stats.phishing;
  totalScansElement.textContent = stats.total;
}

// Handle scan button click
async function handleScan() {
  const url = urlInput.value.trim();
  if (!url) {
    alert('Please enter a URL');
    return;
  }
  
  await scanUrl(url);
  urlInput.value = '';
}

// Scan a URL - UPDATED WITH DEBUG LOGGING
async function scanUrl(url) {
  try {
    console.log("🔍 DEBUG: Starting scan for URL:", url);
    
    // Show scanning state
    setStatus('scanning', 'Scanning...');
    
    // Send request to backend
    console.log("🔍 DEBUG: Sending request to http://localhost:5000/check");
    const response = await fetch('http://localhost:5000/check', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ url })
    });
    
    console.log("🔍 DEBUG: Response status:", response.status);
    console.log("🔍 DEBUG: Response headers:", response.headers);
    
    if (!response.ok) {
      console.error("🔍 DEBUG: Response not OK! Full response:", response);
      const errorText = await response.text();
      console.error("🔍 DEBUG: Response body:", errorText);
      throw new Error(`Network response was not ok: ${response.status} ${errorText}`);
    }
    
    const result = await response.json();
    console.log("🔍 DEBUG: Scan result received:", result);
    
    // Add to history
    const scanResult = {
      url: result.url,
      isPhishing: result.is_phishing,
      probability: result.phishing_probability,
      verdict: result.verdict,
      timestamp: new Date().toISOString()
    };
    
    scanHistory.unshift(scanResult);
    if (scanHistory.length > 50) scanHistory.pop(); // Keep only last 50
    
    // Update UI and save
    updateUI();
    await saveData();
    
    // Update status
    if (scanResult.isPhishing) {
      setStatus('danger', '⚠️ Phishing Detected!');
      if (settings.showWarnings) {
        showWarningNotification(scanResult);
      }
    } else {
      setStatus('safe', '✅ Safe');
    }
    
    console.log("🔍 DEBUG: Scan completed successfully");
    
  } catch (error) {
    console.error('🔍 DEBUG: Scan error details:', error);
    console.error('🔍 DEBUG: Error name:', error.name);
    console.error('🔍 DEBUG: Error message:', error.message);
    console.error('🔍 DEBUG: Error stack:', error.stack);
    setStatus('error', '❌ Scan Failed');
  }
}

// Set status display
function setStatus(type, text) {
  const dot = currentStatusElement.querySelector('.status-dot');
  const textElement = currentStatusElement.querySelector('.status-text');
  
  currentStatusElement.className = 'status ' + type;
  dot.className = 'status-dot';
  textElement.textContent = text;
}

// Update UI with scan history
function updateUI() {
  const stats = calculateStats();
  updateStats(stats);
  
  if (scanHistory.length === 0) {
    resultsContainer.innerHTML = '<p class="empty-results">No scans yet. Enter a URL above.</p>';
    return;
  }
  
  resultsContainer.innerHTML = scanHistory.map((scan, index) => `
    <div class="result-item ${scan.isPhishing ? 'danger' : 'safe'}">
      <div class="result-header">
        <span class="result-icon">${scan.isPhishing ? '⚠️' : '✅'}</span>
        <span class="result-url" title="${scan.url}">${scan.url.substring(0, 40)}${scan.url.length > 40 ? '...' : ''}</span>
        <span class="result-time">${formatTime(scan.timestamp)}</span>
      </div>
      <div class="result-details">
        <span class="result-verdict">${scan.verdict}</span>
        <span class="result-probability">${(scan.probability * 100).toFixed(1)}% confidence</span>
      </div>
    </div>
  `).join('');
}

// Format timestamp
function formatTime(timestamp) {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now - date;
  
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
}

// Show warning notification
function showWarningNotification(scan) {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: '⚠️ Phishing Detected!',
    message: `Potential phishing site detected: ${scan.url.substring(0, 50)}...`,
    priority: 2,
    buttons: [
      { title: 'View Details' }
    ]
  });
}

// Clear history
async function clearHistory() {
  if (confirm('Clear all scan history?')) {
    scanHistory = [];
    await saveData();
    updateUI();
  }
}

// Update settings
async function updateSettings() {
  settings.autoScan = autoScanCheckbox.checked;
  settings.showWarnings = showWarningsCheckbox.checked;
  await saveData();
}