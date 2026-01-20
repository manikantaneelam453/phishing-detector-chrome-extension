import re
import tldextract
from datetime import datetime
import numpy as np
import joblib
from urllib.parse import urlparse
import json

class PhishingDetector:
    def __init__(self, model_path='data/model.pkl'):
        """Initialize the phishing detector"""
        try:
            self.model = joblib.load(model_path)
            self.loaded = True
        except:
            self.model = None
            self.loaded = False
            
        self.feature_names = [
            'url_length', 'num_digits', 'num_special_chars', 'has_ip',
            'num_subdomains', 'has_https', 'tld_length', 'path_length',
            'query_length', 'has_at_symbol', 'has_double_slash',
            'has_redirect', 'has_shortener', 'suspicious_words', 'has_login'
        ]
    
    def extract_url_features(self, url):
        """Extract features from URL only"""
        features = []
        
        # 1. URL Length
        features.append(len(url))
        
        # 2. Number of digits
        features.append(sum(c.isdigit() for c in url))
        
        # 3. Number of special characters
        special_chars = re.findall(r'[!@#$%^&*()\-_=+{}\[\]|\\:;"\'<>,.?/]', url)
        features.append(len(special_chars))
        
        # 4. Has IP address
        ip_pattern = r'\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}'
        features.append(1 if re.search(ip_pattern, url) else 0)
        
        # 5. Number of subdomains
        extracted = tldextract.extract(url)
        subdomains = extracted.subdomain.split('.')
        features.append(len([s for s in subdomains if s]))
        
        # 6. Has HTTPS
        features.append(1 if url.startswith('https://') else 0)
        
        # 7. TLD length
        features.append(len(extracted.suffix))
        
        # 8. Path length
        parsed = urlparse(url)
        features.append(len(parsed.path))
        
        # 9. Query length
        features.append(len(parsed.query))
        
        # 10. Has @ symbol
        features.append(1 if '@' in url else 0)
        
        # 11. Has double slash
        features.append(1 if '//' in url[7:] else 0)
        
        # 12. Has redirect
        redirect_keywords = ['redirect', 'url=', 'goto=', 'link=']
        features.append(1 if any(keyword in url.lower() for keyword in redirect_keywords) else 0)
        
        # 13. URL Shortener
        shorteners = ['bit.ly', 'goo.gl', 'tinyurl', 'ow.ly', 'is.gd', 'buff.ly', 'adf.ly']
        features.append(1 if any(shortener in url for shortener in shorteners) else 0)
        
        # 14. Suspicious words
        suspicious_words = ['secure', 'account', 'login', 'bank', 'confirm', 'verify', 'update']
        features.append(sum(1 for word in suspicious_words if word in url.lower()))
        
        # 15. Login related
        login_words = ['login', 'signin', 'auth', 'authenticate', 'account']
        features.append(1 if any(word in url.lower() for word in login_words) else 0)
        
        return np.array(features).reshape(1, -1)
    
    def combine_features(self, url_features, page_features=None):
        """Combine URL and page features"""
        if page_features:
            # Convert page features to array and combine
            page_feat_array = np.array([
                page_features.get('has_login_form', 0),
                page_features.get('has_password_field', 0),
                page_features.get('has_credit_card_field', 0),
                page_features.get('num_forms', 0),
                page_features.get('num_inputs', 0),
                page_features.get('has_suspicious_words', 0),
                page_features.get('has_brand_names', 0),
                page_features.get('has_external_scripts', 0),
                page_features.get('has_iframes', 0)
            ]).reshape(1, -1)
            return np.hstack([url_features, page_feat_array])
        return url_features
    
    def predict(self, url, page_features=None):
        """Predict if URL is phishing"""
        if not self.loaded:
            return self._default_response(url)
        
        try:
            url_features = self.extract_url_features(url)
            all_features = self.combine_features(url_features, page_features)
            
            prediction = self.model.predict(all_features)[0]
            probability = self.model.predict_proba(all_features)[0]
            
            return {
                "url": url,
                "is_phishing": bool(prediction),
                "phishing_probability": float(probability[1]),
                "features": dict(zip(self.feature_names, url_features[0])),
                "verdict": "⚠️ PHISHING DETECTED" if prediction else "✅ SAFE",
                "confidence": "high" if probability[1] > 0.8 else 
                            "medium" if probability[1] > 0.6 else "low"
            }
        except Exception as e:
            print(f"Prediction error: {e}")
            return self._default_response(url)
    
    def _default_response(self, url):
        """Default response when model fails"""
        # Simple rule-based fallback
        is_phishing = any(pattern in url.lower() for pattern in [
            'login', 'secure', 'verify', 'account', 'bank'
        ]) and not any(domain in url for domain in [
            'google.com', 'facebook.com', 'github.com', 'python.org'
        ])
        
        return {
            "url": url,
            "is_phishing": is_phishing,
            "phishing_probability": 0.7 if is_phishing else 0.2,
            "verdict": "⚠️ PHISHING DETECTED" if is_phishing else "✅ SAFE",
            "confidence": "low",
            "features": {},
            "fallback": True
        }
    
    def batch_predict(self, urls):
        """Predict multiple URLs"""
        results = []
        for url in urls:
            results.append(self.predict(url))
        return results

# Global detector instance
detector = PhishingDetector()