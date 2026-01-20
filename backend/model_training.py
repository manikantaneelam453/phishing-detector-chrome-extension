import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report
import joblib
import os
from phishing_detector import PhishingDetector

def create_training_data():
    """Create training dataset with labeled URLs"""
    data = {
        'url': [
            # Legitimate URLs (0)
            'https://www.google.com',
            'https://github.com',
            'https://stackoverflow.com',
            'https://www.python.org',
            'https://www.microsoft.com',
            'https://www.apple.com',
            'https://www.amazon.com',
            'https://www.youtube.com',
            'https://www.facebook.com',
            'https://www.twitter.com',
            'https://www.linkedin.com',
            'https://www.instagram.com',
            'https://www.netflix.com',
            'https://www.dropbox.com',
            'https://www.reddit.com',
            'https://www.wikipedia.org',
            'https://www.nytimes.com',
            'https://www.cnn.com',
            'https://www.bbc.com',
            'https://www.ebay.com',
            
            # Phishing URLs (1)
            'http://secure-bank-login.com',
            'https://verify-account-update.com/login',
            'http://192.168.1.100/account',
            'https://paypal-secure-verify.com',
            'http://google-login-security.com',
            'https://facebook-account-confirm.net',
            'http://apple-id-verify.xyz',
            'https://microsoft-account-update.cc',
            'http://bankofamerica-secure-login.ru',
            'https://chase-online-banking.gq',
            'http://secure-wellsfargo-update.com',
            'https://netflix-account-renewal.xyz',
            'http://amazon-payment-confirm.cc',
            'https://paypal-verification-online.com',
            'http://google-drive-secure-login.net',
            'https://microsoft-office-verify.com',
            'http://apple-icloud-recovery.xyz',
            'https://facebook-password-reset.cc',
            'http://twitter-account-confirm.net',
            'https://linkedin-profile-verify.xyz'
        ],
        'label': [0]*20 + [1]*20  # 20 legitimate, 20 phishing
    }
    
    return pd.DataFrame(data)

def train_model():
    """Train the phishing detection model"""
    print("Creating training dataset...")
    df = create_training_data()
    
    print("Extracting features...")
    detector = PhishingDetector(model_path=None)
    features = []
    
    for url in df['url']:
        feat = detector.extract_url_features(url)
        features.append(feat[0])
    
    X = np.array(features)
    y = df['label'].values
    
    print(f"Dataset shape: {X.shape}")
    print(f"Classes: {np.bincount(y)}")
    
    # Split data
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    
    print(f"Training samples: {X_train.shape[0]}")
    print(f"Testing samples: {X_test.shape[0]}")
    
    # Train model
    print("Training Random Forest model...")
    model = RandomForestClassifier(
        n_estimators=100,
        max_depth=10,
        random_state=42,
        class_weight='balanced'
    )
    model.fit(X_train, y_train)
    
    # Evaluate
    y_pred = model.predict(X_test)
    accuracy = accuracy_score(y_test, y_pred)
    
    print(f"\n✅ Model Accuracy: {accuracy:.2%}")
    print("\nClassification Report:")
    print(classification_report(y_test, y_pred, target_names=['Legitimate', 'Phishing']))
    
    # Save model
    os.makedirs('data', exist_ok=True)
    joblib.dump(model, 'data/model.pkl')
    print(f"\nModel saved to data/model.pkl")
    
    # Feature importance
    feature_importance = pd.DataFrame({
        'feature': detector.feature_names,
        'importance': model.feature_importances_
    }).sort_values('importance', ascending=False)
    
    print("\nTop 5 Important Features:")
    print(feature_importance.head(10).to_string(index=False))
    
    return model, accuracy

if __name__ == "__main__":
    model, accuracy = train_model()
    print(f"\n🎉 Training complete! Model accuracy: {accuracy:.2%}")