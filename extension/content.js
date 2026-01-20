// Content script that runs on every page
let currentScan = null;

// Listen for messages from background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'scanPage') {
    scanCurrentPage(request.url);
  }
  return true;
});

// Scan current page
async function scanCurrentPage(url) {
  try {
    // Extract features from current page
    const pageFeatures = extractPageFeatures();
    
    // Send to backend for analysis
    const response = await fetch('http://localhost:5000/check', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ 
        url,
        page_features: pageFeatures 
      })
    });
    
    if (!response.ok) throw new Error('Network response was not ok');
    
    const result = await response.json();
    currentScan = result;
    
    // Send result to background script
    chrome.runtime.sendMessage({
      action: 'scanResult',
      result: result
    });
    
    // If phishing detected, inject warning banner
    if (result.is_phishing && result.phishing_probability > 0.7) {
      injectWarningBanner(result);
      
      // Ask if user wants to navigate away
      if (confirm(`⚠️ Phishing Detected!\n\nThis site (${url}) appears to be a phishing site with ${(result.phishing_probability * 100).toFixed(1)}% confidence.\n\nDo you want to leave this page?`)) {
        chrome.runtime.sendMessage({
          action: 'showWarning',
          url: url,
          result: result
        });
      }
    }
    
  } catch (error) {
    console.error('Page scan error:', error);
  }
}

// Extract features from current page
function extractPageFeatures() {
  const features = {
    has_login_form: document.querySelector('input[type="password"], form[action*="login"], form[action*="signin"]') !== null,
    has_password_field: document.querySelector('input[type="password"]') !== null,
    has_credit_card_field: document.querySelector('input[type="tel"][name*="card"], input[name*="credit"]') !== null,
    num_forms: document.querySelectorAll('form').length,
    num_inputs: document.querySelectorAll('input, textarea, select').length,
    has_suspicious_words: checkSuspiciousWords(),
    has_brand_names: checkBrandNames(),
    has_external_scripts: document.querySelectorAll('script[src^="http://"], script[src^="https://"]').length,
    has_iframes: document.querySelectorAll('iframe').length,
    page_title: document.title,
    meta_keywords: document.querySelector('meta[name="keywords"]')?.content || '',
    meta_description: document.querySelector('meta[name="description"]')?.content || ''
  };
  
  return features;
}

// Check for suspicious words in page
function checkSuspiciousWords() {
  const suspiciousWords = [
    'verify', 'confirm', 'update', 'security', 'alert', 'warning',
    'urgent', 'important', 'immediately', 'account', 'login',
    'password', 'banking', 'financial', 'personal', 'information'
  ];
  
  const pageText = document.body.innerText.toLowerCase();
  return suspiciousWords.some(word => pageText.includes(word));
}

// Check for brand names in page
function checkBrandNames() {
  const brands = [
    'paypal', 'google', 'facebook', 'apple', 'microsoft', 'amazon',
    'netflix', 'bankofamerica', 'chase', 'wellsfargo', 'citibank'
  ];
  
  const pageText = document.body.innerText.toLowerCase();
  return brands.some(brand => pageText.includes(brand));
}

// Inject warning banner into page
function injectWarningBanner(result) {
  if (document.getElementById('phishing-warning-banner')) return;
  
  const banner = document.createElement('div');
  banner.id = 'phishing-warning-banner';
  banner.innerHTML = `
    <div class="warning-content">
      <div class="warning-icon">⚠️</div>
      <div class="warning-text">
        <strong>Phishing Warning:</strong> This site appears to be suspicious.
        <span class="warning-details">Confidence: ${(result.phishing_probability * 100).toFixed(1)}%</span>
      </div>
      <button class="warning-close">×</button>
    </div>
  `;
  
  // Add styles
  const styles = document.createElement('style');
  styles.textContent = `
    #phishing-warning-banner {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      background: linear-gradient(135deg, #ff6b6b, #ee5a52);
      color: white;
      padding: 12px 20px;
      z-index: 999999;
      box-shadow: 0 2px 10px rgba(0,0,0,0.2);
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
    .warning-content {
      display: flex;
      align-items: center;
      justify-content: space-between;
      max-width: 1200px;
      margin: 0 auto;
    }
    .warning-icon {
      font-size: 24px;
      margin-right: 15px;
    }
    .warning-text {
      flex: 1;
      font-size: 14px;
    }
    .warning-details {
      margin-left: 10px;
      opacity: 0.9;
      font-size: 13px;
    }
    .warning-close {
      background: rgba(255,255,255,0.2);
      border: none;
      color: white;
      width: 30px;
      height: 30px;
      border-radius: 50%;
      cursor: pointer;
      font-size: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .warning-close:hover {
      background: rgba(255,255,255,0.3);
    }
  `;
  
  document.head.appendChild(styles);
  document.body.prepend(banner);
  
  // Add close functionality
  banner.querySelector('.warning-close').addEventListener('click', () => {
    banner.remove();
  });
}

// Auto-scan when page loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => scanCurrentPage(window.location.href), 1000);
  });
} else {
  setTimeout(() => scanCurrentPage(window.location.href), 1000);
}