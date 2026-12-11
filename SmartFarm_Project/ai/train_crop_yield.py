import os
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import r2_score, mean_absolute_error, mean_squared_error

# Paths
AI_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(os.path.dirname(AI_DIR))
DATASET_PATH = os.path.join(PROJECT_ROOT, "Project_Datasets", "crop_yield.csv")
MODEL_DIR = os.path.join(AI_DIR, "model")
MODEL_SAVE_PATH = os.path.join(MODEL_DIR, "crop_yield_model.joblib")
META_SAVE_PATH = os.path.join(MODEL_DIR, "crop_yield_meta.json")

os.makedirs(MODEL_DIR, exist_ok=True)

print(f"Loading dataset from: {DATASET_PATH}")
df = pd.read_csv(DATASET_PATH)

# Strip whitespace from string columns
df['Crop'] = df['Crop'].str.strip()
df['Season'] = df['Season'].str.strip()
df['State'] = df['State'].str.strip()

print(f"Dataset shape before cleaning: {df.shape}")

# Filter out non-positive or anomalous records
df = df.dropna(subset=['Crop', 'Season', 'State', 'Area', 'Annual_Rainfall', 'Yield'])
df = df[(df['Area'] > 0) & (df['Yield'] > 0) & (df['Annual_Rainfall'] > 0)]

# Filter biological yield ceilings (Sugarcane can reach ~120 t/ha; most grains cap at 15 t/ha)
def is_valid_yield(row):
    crop = row['Crop'].lower()
    y = row['Yield']
    if 'sugarcane' in crop:
        return y <= 150.0
    return y <= 40.0

df = df[df.apply(is_valid_yield, axis=1)]
print(f"Cleaned dataset shape: {df.shape}")

# Precompute regional & crop agronomic defaults (useful when mobile user doesn't specify fertilizer/pesticides)
crop_defaults = {}
for crop, grp in df.groupby('Crop'):
    crop_defaults[crop] = {
        'avg_yield_tha': round(grp['Yield'].median(), 3),
        'avg_fertilizer_per_ha': round((grp['Fertilizer'] / grp['Area']).median(), 2) if grp['Area'].sum() > 0 else 100.0,
        'avg_pesticide_per_ha': round((grp['Pesticide'] / grp['Area']).median(), 2) if grp['Area'].sum() > 0 else 0.5,
        'optimal_rainfall_mm': round(grp['Annual_Rainfall'].median(), 1)
    }

# Define Features and Target
categorical_features = ['Crop', 'Season', 'State']
numerical_features = ['Area', 'Annual_Rainfall', 'Fertilizer', 'Pesticide']
target_col = 'Yield'

X = df[categorical_features + numerical_features]
y = df[target_col]

# Train-Test Split (80% Train, 20% Test)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)
print(f"Training samples: {len(X_train)}, Testing samples: {len(X_test)}")

# Preprocessor Pipeline
preprocessor = ColumnTransformer(
    transformers=[
        ('cat', OneHotEncoder(handle_unknown='ignore', sparse_output=False), categorical_features),
        ('num', StandardScaler(), numerical_features)
    ]
)

# Random Forest Regressor Pipeline
model_pipeline = Pipeline(steps=[
    ('preprocessor', preprocessor),
    ('regressor', RandomForestRegressor(
        n_estimators=100,
        max_depth=16,
        min_samples_split=4,
        min_samples_leaf=2,
        n_jobs=-1,
        random_state=42
    ))
])

print("Training Random Forest Regressor (100 trees)...")
model_pipeline.fit(X_train, y_train)

# Evaluation
y_pred = model_pipeline.predict(X_test)
r2 = r2_score(y_test, y_pred)
mae = mean_absolute_error(y_test, y_pred)
rmse = np.sqrt(mean_squared_error(y_test, y_pred))

print("\n" + "="*45)
print(" MODEL EVALUATION METRICS ")
print("="*45)
print(f"R² Score (Accuracy):        {r2:.4f} ({r2*100:.2f}%)")
print(f"Mean Absolute Error (MAE):  {mae:.4f} Tonnes/Ha")
print(f"Root Mean Sq Error (RMSE):  {rmse:.4f} Tonnes/Ha")
print("="*45)

# Save Model Pipeline
joblib.dump(model_pipeline, MODEL_SAVE_PATH)
print(f"\nModel pipeline successfully serialized to:\n  {MODEL_SAVE_PATH}")
print(f"Model file size: {os.path.getsize(MODEL_SAVE_PATH) / (1024*1024):.2f} MB")

# Save Metadata
meta = {
    "version": "1.0",
    "algorithm": "RandomForestRegressor",
    "n_estimators": 100,
    "metrics": {
        "r2_score": round(r2, 4),
        "mae": round(mae, 4),
        "rmse": round(rmse, 4)
    },
    "features": {
        "categorical": categorical_features,
        "numerical": numerical_features
    },
    "supported_crops": sorted(list(df['Crop'].unique())),
    "supported_states": sorted(list(df['State'].unique())),
    "supported_seasons": sorted(list(df['Season'].unique())),
    "crop_defaults": crop_defaults
}

with open(META_SAVE_PATH, "w") as f:
    json.dump(meta, f, indent=2)
print(f"Metadata saved to:\n  {META_SAVE_PATH}")

# Verification Test: Predict for 2 Acres Rice in Pune (Maharashtra) during Kharif
def test_sample_prediction():
    acres = 2.0
    ha = acres * 0.404686
    crop = "Rice"
    defaults = crop_defaults.get(crop, {})
    sample = pd.DataFrame([{
        'Crop': crop,
        'Season': 'Kharif',
        'State': 'Maharashtra',
        'Area': ha,
        'Annual_Rainfall': 1050.0,
        'Fertilizer': defaults.get('avg_fertilizer_per_ha', 150.0) * ha,
        'Pesticide': defaults.get('avg_pesticide_per_ha', 0.5) * ha
    }])
    
    predicted_tha = model_pipeline.predict(sample)[0]
    total_tonnes = predicted_tha * ha
    total_quintals = total_tonnes * 10.0
    
    print("\n--- SAMPLE INFERENCE TEST ---")
    print(f"Crop: {crop} | State: Maharashtra | Season: Kharif")
    print(f"Farm Area: {acres} Acres ({ha:.2f} Hectares)")
    print(f"Predicted Yield: {predicted_tha:.2f} Tonnes/Ha")
    print(f"Total Production for {acres} Acres: {total_tonnes:.2f} Metric Tonnes (~{total_quintals:.1f} Quintals)")

test_sample_prediction()
