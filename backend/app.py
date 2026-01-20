from flask import Flask, request, jsonify
from flask_cors import CORS  # <-- ADD THIS IMPORT
import joblib
import numpy as np
import re
import tldextract
from urllib.parse import urlparse
from phishing_detector import detector
import json

app = Flask(__name__)
CORS(app)  # <-- ADD THIS LINE (crucial for Chrome extension!)

@app.route('/')
def index():
    return jsonify({
        "status": "online",
        "service": "Phishing Detection API",
        "version": "1.0.0",
        "cors_enabled": True  # <-- Add this confirmation
    })

@app.route('/check', methods=['POST', 'OPTIONS'])  # <-- Add OPTIONS method
def check_url():
    """Check if a URL is phishing"""
    # Handle preflight CORS request
    if request.method == 'OPTIONS':
        return '', 200
    
    try:
        data = request.get_json()
        if not data or 'url' not in data:
            return jsonify({"error": "No URL provided"}), 400
        
        url = data['url']
        page_features = data.get('page_features')
        
        result = detector.predict(url, page_features)
        
        # Add CORS headers to response
        response = jsonify(result)
        response.headers.add('Access-Control-Allow-Origin', '*')
        response.headers.add('Access-Control-Allow-Headers', 'Content-Type')
        response.headers.add('Access-Control-Allow-Methods', 'POST, OPTIONS')
        
        return response
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/batch-check', methods=['POST', 'OPTIONS'])  # <-- Add OPTIONS
def batch_check():
    """Check multiple URLs"""
    # Handle preflight CORS request
    if request.method == 'OPTIONS':
        return '', 200
    
    try:
        data = request.get_json()
        if not data or 'urls' not in data:
            return jsonify({"error": "No URLs provided"}), 400
        
        urls = data['urls']
        results = detector.batch_predict(urls)
        
        response = jsonify({
            "count": len(results),
            "results": results
        })
        
        # Add CORS headers
        response.headers.add('Access-Control-Allow-Origin', '*')
        
        return response
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/health', methods=['GET', 'OPTIONS'])  # <-- Add OPTIONS
def health_check():
    """Health check endpoint"""
    # Handle preflight CORS request
    if request.method == 'OPTIONS':
        return '', 200
    
    response = jsonify({
        "status": "healthy",
        "model_loaded": detector.loaded,
        "timestamp": "2024-01-01T00:00:00Z",
        "cors_enabled": True
    })
    
    # Add CORS headers
    response.headers.add('Access-Control-Allow-Origin', '*')
    
    return response

@app.route('/features', methods=['POST', 'OPTIONS'])  # <-- Add OPTIONS
def get_features():
    """Get features for a URL"""
    # Handle preflight CORS request
    if request.method == 'OPTIONS':
        return '', 200
    
    try:
        data = request.get_json()
        url = data.get('url')
        
        if not url:
            return jsonify({"error": "No URL provided"}), 400
        
        features = detector.extract_url_features(url)
        feature_dict = dict(zip(detector.feature_names, features[0]))
        
        response = jsonify({
            "url": url,
            "features": feature_dict
        })
        
        # Add CORS headers
        response.headers.add('Access-Control-Allow-Origin', '*')
        
        return response
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/test-cors', methods=['GET', 'OPTIONS'])
def test_cors():
    """Test endpoint specifically for CORS"""
    if request.method == 'OPTIONS':
        response = app.make_default_options_response()
        response.headers['Access-Control-Allow-Origin'] = '*'
        response.headers['Access-Control-Allow-Headers'] = 'Content-Type'
        response.headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS'
        return response
    
    return jsonify({
        "message": "CORS is working!",
        "chrome_extension_compatible": True,
        "allowed_origins": "*",
        "timestamp": "2024-01-01T00:00:00Z"
    })

if __name__ == '__main__':
    print("=" * 60)
    print("Starting Phishing Detection API with CORS support...")
    print("✅ CORS is ENABLED for Chrome extension")
    print("=" * 60)
    print("API running on:")
    print("  • http://localhost:5000")
    print("  • http://127.0.0.1:5000")
    print("  • http://0.0.0.0:5000")
    print("\nEndpoints:")
    print("  POST /check      - Check single URL")
    print("  POST /batch-check - Check multiple URLs")
    print("  GET  /health     - Health check")
    print("  POST /features   - Get URL features")
    print("  GET  /test-cors  - Test CORS connection")
    print("\nTest CORS with:")
    print("  curl -X GET http://localhost:5000/test-cors")
    print("=" * 60)
    
    app.run(debug=True, host='0.0.0.0', port=5000)