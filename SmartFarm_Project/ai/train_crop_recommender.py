import os
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report

# Paths
AI_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(os.path.dirname(AI_DIR))
DATASETS_DIR = os.path.join(PROJECT_ROOT, "Project_Datasets")
DATASET_PATH = os.path.join(DATASETS_DIR, "crop_recommendation_v1.csv.csv")
MODEL_DIR = os.path.join(AI_DIR, "model")
MODEL_SAVE_PATH = os.path.join(MODEL_DIR, "crop_recommender_model.joblib")
META_SAVE_PATH = os.path.join(MODEL_DIR, "crop_recommender_meta.json")

os.makedirs(MODEL_DIR, exist_ok=True)

print(f"Loading dataset: {DATASET_PATH}")
df = pd.read_csv(DATASET_PATH)

features = ['N', 'P', 'K', 'temperature', 'humidity', 'ph', 'rainfall']
target = 'label'

X = df[features]
y = df[target]

# Train-test split (80% train, 20% test, stratified)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

pipeline = Pipeline([
    ('scaler', StandardScaler()),
    ('rf', RandomForestClassifier(n_estimators=100, max_depth=16, random_state=42, n_jobs=-1))
])

print("Training Random Forest Classifier on 2,200 rows...")
pipeline.fit(X_train, y_train)

y_pred = pipeline.predict(X_test)
acc = accuracy_score(y_test, y_pred)

print("\n" + "="*50)
print(" CROP RECOMMENDER CLASSIFIER ACCURACY ")
print("="*50)
print(f"Accuracy: {acc:.4f} ({acc*100:.2f}%)")
print("="*50)

# Save model
joblib.dump(pipeline, MODEL_SAVE_PATH)
print(f"\nModel saved to:\n  {MODEL_SAVE_PATH}")
print(f"Model file size: {os.path.getsize(MODEL_SAVE_PATH) / (1024*1024):.2f} MB")

# Compute baseline averages per crop for inference
crop_baselines = {}
for crop, grp in df.groupby('label'):
    crop_baselines[crop] = {
        'avg_N': round(grp['N'].mean(), 1),
        'avg_P': round(grp['P'].mean(), 1),
        'avg_K': round(grp['K'].mean(), 1),
        'avg_temp': round(grp['temperature'].mean(), 1),
        'avg_humidity': round(grp['humidity'].mean(), 1),
        'avg_ph': round(grp['ph'].mean(), 2),
        'avg_rainfall': round(grp['rainfall'].mean(), 1)
    }

meta = {
    "version": "1.0",
    "algorithm": "RandomForestClassifier",
    "n_estimators": 100,
    "accuracy": round(acc, 4),
    "features": features,
    "classes": sorted(list(df['label'].unique())),
    "crop_baselines": crop_baselines,
    "district_soil_profiles": {
        "Pune": {"N": 70.0, "P": 45.0, "K": 50.0, "ph": 7.1, "soil_type": "Black / Clayey Loam"},
        "Maharashtra": {"N": 65.0, "P": 42.0, "K": 48.0, "ph": 7.0, "soil_type": "Black Cotton Soil"},
        "Default": {"N": 70.0, "P": 50.0, "K": 50.0, "ph": 6.8, "soil_type": "Alluvial Loam"}
    }
}

with open(META_SAVE_PATH, "w") as f:
    json.dump(meta, f, indent=2)
print(f"Metadata saved to:\n  {META_SAVE_PATH}")

# Quick test with Pune conditions
test_sample = pd.DataFrame([{
    'N': 70.0,
    'P': 45.0,
    'K': 50.0,
    'temperature': 22.9,
    'humidity': 75.0,
    'ph': 7.1,
    'rainfall': 120.0
}])

top_pred = pipeline.predict(test_sample)[0]
probs = pipeline.predict_proba(test_sample)[0]
classes = pipeline.classes_
top_indices = np.argsort(probs)[::-1][:5]

print("\n--- SAMPLE INFERENCE TEST (Pune, 22.9°C, 75% humidity, 120mm rain) ---")
print(f"Predicted Top Crop: {top_pred}")
print("Top 5 Candidate Probabilities:")
for idx in top_indices:
    print(f"  • {classes[idx].capitalize()}: {probs[idx]*100:.1f}%")
