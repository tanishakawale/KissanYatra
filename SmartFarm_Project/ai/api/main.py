import io
import json
import os
import math
from typing import Optional, List
import numpy as np
import pandas as pd
from PIL import Image, ImageOps, UnidentifiedImageError
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv
from starlette.concurrency import run_in_threadpool

load_dotenv(os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env"))

app = FastAPI(title="Smart Farm AI & Crop Advisory API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in os.getenv(
        "KISSAN_CORS_ORIGINS", "http://localhost:8081,http://127.0.0.1:8081").split(",") if origin.strip()],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

# Paths
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_PATH = os.path.join(BASE_DIR, "model", "disease_model.keras")
CLASS_NAMES_PATH = os.path.join(BASE_DIR, "model", "class_names.json")
DISEASE_INFO_PATH = os.path.join(BASE_DIR, "disease_info.json")
YIELD_MODEL_PATH = os.path.join(BASE_DIR, "model", "crop_yield_model.joblib")
YIELD_META_PATH = os.path.join(BASE_DIR, "model", "crop_yield_meta.json")
RECOMMENDER_MODEL_PATH = os.path.join(BASE_DIR, "model", "crop_recommender_model.joblib")
RECOMMENDER_META_PATH = os.path.join(BASE_DIR, "model", "crop_recommender_meta.json")

# 1. Load Leaf Disease Model & Metadata
class_names = []
if os.path.exists(CLASS_NAMES_PATH):
    with open(CLASS_NAMES_PATH, "r") as f:
        class_names = json.load(f)

disease_info = {}
if os.path.exists(DISEASE_INFO_PATH):
    with open(DISEASE_INFO_PATH, "r") as f:
        disease_info = json.load(f)

disease_model = None
try:
    import keras
    if os.path.exists(MODEL_PATH):
        disease_model = keras.models.load_model(MODEL_PATH, compile=False)
        if len(class_names) != disease_model.output_shape[-1]:
            disease_model = None
            raise ValueError("Disease class mapping does not match output width")
        print("TensorFlow leaf disease model loaded successfully.")
except Exception as e:
    print(f"Notice: TensorFlow disease model load deferred/fallback: {e}")

# 2. Load Random Forest Crop Yield Model & Metadata
yield_model = None
yield_meta = {}
try:
    import joblib
    if os.path.exists(YIELD_MODEL_PATH):
        yield_model = joblib.load(YIELD_MODEL_PATH)
        print("Scikit-Learn Crop Yield Random Forest model loaded successfully.")
    if os.path.exists(YIELD_META_PATH):
        with open(YIELD_META_PATH, "r") as f:
            yield_meta = json.load(f)
        print("Crop yield metadata and defaults loaded.")
except Exception as e:
    print(f"Notice: Crop yield model load error: {e}")

# 3. Load Random Forest Crop Recommender Classifier Model & Metadata
recommender_model = None
recommender_meta = {}
try:
    import joblib
    if os.path.exists(RECOMMENDER_MODEL_PATH):
        recommender_model = joblib.load(RECOMMENDER_MODEL_PATH)
        print("Scikit-Learn Crop Recommender Classifier model loaded successfully.")
    if os.path.exists(RECOMMENDER_META_PATH):
        with open(RECOMMENDER_META_PATH, "r") as f:
            recommender_meta = json.load(f)
        print("Crop recommender metadata and district profiles loaded.")
except Exception as e:
    print(f"Notice: Crop recommender model load error: {e}")

# Agro-climatic knowledge base for Maharashtra & Regional India
REGIONAL_CROP_PROFILES = {
    "Rice": {
        "dataset_key": "Rice",
        "display_name": "Rice (Paddy)",
        "seasons": ["Kharif", "Whole Year"],
        "temp_opt": (21.0, 32.0),
        "rain_opt_mm": 900.0,
        "notes": "Optimal for high humidity and standing water; strong monsoon response in Western & Coastal regions.",
        "districts_favored": ["Pune", "Thane", "Raigad", "Ratnagiri", "Kolhapur", "Satara", "Sindhudurg"],
        "oversupply_risk": "Low"
    },
    "Soyabean": {
        "dataset_key": "Soyabean",
        "display_name": "Soybean (JS 335)",
        "seasons": ["Kharif"],
        "temp_opt": (20.0, 30.0),
        "rain_opt_mm": 650.0,
        "notes": "Excellent soil-nitrogen restoration; robust market liquidity across Maharashtra mandis.",
        "districts_favored": ["Pune", "Satara", "Solapur", "Nagpur", "Amravati", "Latur", "Nanded"],
        "oversupply_risk": "Balanced"
    },
    "Cotton(lint)": {
        "dataset_key": "Cotton(lint)",
        "display_name": "Cotton (Bt-II)",
        "seasons": ["Kharif"],
        "temp_opt": (22.0, 34.0),
        "rain_opt_mm": 700.0,
        "notes": "High economic value in deep black soils with warm seasonal weather and moderate rainfall.",
        "districts_favored": ["Nagpur", "Amravati", "Yavatmal", "Jalgaon", "Aurangabad", "Pune"],
        "oversupply_risk": "Moderate"
    },
    "Sugarcane": {
        "dataset_key": "Sugarcane",
        "display_name": "Sugarcane (Co 86032)",
        "seasons": ["Kharif", "Whole Year"],
        "temp_opt": (22.0, 35.0),
        "rain_opt_mm": 1200.0,
        "notes": "Major cash crop in Western Maharashtra with reliable sugar mill procurement networks.",
        "districts_favored": ["Pune", "Satara", "Kolhapur", "Sangli", "Ahmednagar", "Solapur"],
        "oversupply_risk": "Low"
    },
    "Maize": {
        "dataset_key": "Maize",
        "display_name": "Maize (Corn)",
        "seasons": ["Kharif", "Rabi"],
        "temp_opt": (18.0, 30.0),
        "rain_opt_mm": 600.0,
        "notes": "Fast 90-100 day cycle with diverse feed and commercial processing industrial demand.",
        "districts_favored": ["Pune", "Nashik", "Dhule", "Jalgaon", "Kolhapur"],
        "oversupply_risk": "Low"
    },
    "Arhar/Tur": {
        "dataset_key": "Arhar/Tur",
        "display_name": "Pigeon Pea (Tur / Arhar)",
        "seasons": ["Kharif"],
        "temp_opt": (20.0, 32.0),
        "rain_opt_mm": 600.0,
        "notes": "Deep taproot system providing high drought resilience; ideal for intercropping rotation.",
        "districts_favored": ["Pune", "Latur", "Nanded", "Amravati", "Yavatmal", "Akola"],
        "oversupply_risk": "Low"
    },
    "Gram": {
        "dataset_key": "Gram",
        "display_name": "Chickpea (Chana)",
        "seasons": ["Rabi"],
        "temp_opt": (12.0, 25.0),
        "rain_opt_mm": 400.0,
        "notes": "Top winter pulse crop; low water requirement and highly valued in domestic pulse markets.",
        "districts_favored": ["Pune", "Ahmednagar", "Solapur", "Latur", "Aurangabad"],
        "oversupply_risk": "Balanced"
    },
    "Wheat": {
        "dataset_key": "Wheat",
        "display_name": "Wheat (Sharbati / Lokwan)",
        "seasons": ["Rabi"],
        "temp_opt": (12.0, 24.0),
        "rain_opt_mm": 450.0,
        "notes": "Cool winter grain with stable government MSP procurement and staple food demand.",
        "districts_favored": ["Pune", "Nashik", "Dhule", "Ahmednagar"],
        "oversupply_risk": "Balanced"
    },
    "Groundnut": {
        "dataset_key": "Groundnut",
        "display_name": "Groundnut (Peanut)",
        "seasons": ["Kharif", "Summer"],
        "temp_opt": (22.0, 32.0),
        "rain_opt_mm": 550.0,
        "notes": "High oil and protein content, suitable for well-drained sandy loam soils.",
        "districts_favored": ["Pune", "Satara", "Kolhapur", "Dhule", "Jalgaon"],
        "oversupply_risk": "Low"
    },
    "Onion": {
        "dataset_key": "Onion",
        "display_name": "Onion (Nashik Red)",
        "seasons": ["Kharif", "Rabi"],
        "temp_opt": (16.0, 28.0),
        "rain_opt_mm": 600.0,
        "notes": "High-value horticulture crop with major trading hubs in Western Maharashtra.",
        "districts_favored": ["Pune", "Nashik", "Ahmednagar", "Solapur"],
        "oversupply_risk": "Moderate"
    }
}


# --- HYBRID YIELD CALCULATION HELPER ---
def compute_hybrid_yield(
    crop_name: str,
    farm_size_acres: float,
    state: str = "Maharashtra",
    season: str = "Kharif",
    temp_c: float = 22.6,
    rain_mm: float = 3.3,
    annual_rainfall_mm: Optional[float] = None
):
    ha = farm_size_acres * 0.404686
    profile = REGIONAL_CROP_PROFILES.get(crop_name, {})
    dataset_key = profile.get("dataset_key", crop_name)
    crop_defaults = yield_meta.get("crop_defaults", {}).get(dataset_key, {})
    
    annual_rain = annual_rainfall_mm if annual_rainfall_mm is not None else crop_defaults.get("optimal_rainfall_mm")
    base_yield_tha = crop_defaults.get("avg_yield_tha")
    source = "Historical crop median" if base_yield_tha is not None else "Unavailable"
    supported = all(value in yield_meta.get(key, []) for key, value in [
        ("supported_crops", dataset_key), ("supported_states", state), ("supported_seasons", season)])
    if yield_model is not None and supported and annual_rain is not None:
        try:
            input_df = pd.DataFrame([{
                "Crop": dataset_key, "Season": season, "State": state,
                "Area": ha, "Annual_Rainfall": annual_rain,
                "Fertilizer": crop_defaults["avg_fertilizer_per_ha"] * ha,
                "Pesticide": crop_defaults["avg_pesticide_per_ha"] * ha,
            }])
            predicted = float(yield_model.predict(input_df)[0])
            if math.isfinite(predicted) and predicted > 0:
                base_yield_tha = predicted
                source = "Random Forest scenario estimate"
        except Exception as e:
            print(f"Yield inference fallback for {crop_name}: {e}")
    total_tonnes = base_yield_tha * ha if base_yield_tha is not None else None
    total_quintals = total_tonnes * 10 if total_tonnes is not None else None
    return {
        "total_quintals": round(total_quintals, 1) if total_quintals is not None else None,
        "total_tonnes": round(total_tonnes, 2) if total_tonnes is not None else None,
        "quintals_per_acre": round(total_quintals / farm_size_acres, 1) if total_quintals is not None else None,
        "range_quintals": "Not calibrated", "range_tonnes": "Not calibrated",
        "weather_impact": "Seasonal estimate; daily weather is not annual rainfall.",
        "base_yield_tha": round(base_yield_tha, 2) if base_yield_tha is not None else None,
        "adjusted_yield_tha": round(base_yield_tha, 2) if base_yield_tha is not None else None,
        "estimate_source": source, "annual_rainfall_mm": annual_rain,
        "rainfall_source": "User input" if annual_rainfall_mm is not None else "Historical crop median",
        "input_note": "Fertilizer and pesticide quantities use historical crop defaults; not application advice."
    }


# ==========================================
# PYDANTIC SCHEMAS
# ==========================================
class YieldRequest(BaseModel):
    crop: str = Field(min_length=1, max_length=100)
    farm_size_acres: float = Field(default=2.0, gt=0, le=10000)
    state: str = "Maharashtra"
    district: str = "Pune"
    season: Optional[str] = "Kharif"
    temperature_c: float = Field(default=22.6, ge=-30, le=65)
    precipitation_mm: float = Field(default=3.3, ge=0, le=1000)
    annual_rainfall_mm: Optional[float] = Field(default=None, ge=0, le=12000)

class RecommendationRequest(BaseModel):
    latitude: float = Field(default=18.5204, ge=-90, le=90)
    longitude: float = Field(default=73.8567, ge=-180, le=180)
    district: str = "Pune"
    state: str = "Maharashtra"
    locality: Optional[str] = "Shivajinagar / Haveli"
    temperature_c: float = Field(default=22.6, ge=-30, le=65)
    precipitation_mm: float = Field(default=3.3, ge=0, le=1000)
    annual_rainfall_mm: Optional[float] = Field(default=None, ge=0, le=12000)
    farm_size_acres: float = Field(default=2.0, gt=0, le=10000)
    season: Optional[str] = None
    nitrogen: Optional[float] = Field(default=None, ge=0, le=1000)
    phosphorus: Optional[float] = Field(default=None, ge=0, le=1000)
    potassium: Optional[float] = Field(default=None, ge=0, le=1000)
    soil_ph: Optional[float] = Field(default=None, ge=0, le=14)
    humidity: Optional[float] = Field(default=None, ge=0, le=100)
    seasonal_rainfall_mm: Optional[float] = Field(default=None, ge=0, le=12000)


# ==========================================
# API ROUTES
# ==========================================
@app.get("/")
def home():
    return {
        "status": "online",
        "service": "Smart Farm Advisory & AI API (Dual ML Engine: Recommender + Yield)",
        "models": {
            "disease_cnn_loaded": disease_model is not None,
            "crop_recommender_rf_loaded": recommender_model is not None,
            "recommender_training_holdout_accuracy": recommender_meta.get("accuracy"),
            "crop_yield_rf_loaded": yield_model is not None,
            "yield_training_holdout_r2": yield_meta.get("metrics", {}).get("r2_score"),
            "supported_crops_count": len(yield_meta.get("supported_crops", []))
        },
        "endpoints": [
            "/predict-disease (POST)",
            "/predict-yield (POST)",
            "/recommend-crops-with-yield (POST)",
            "/health (GET)"
        ]
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "disease_model_ready": disease_model is not None,
        "recommender_model_ready": recommender_model is not None,
        "yield_model_ready": yield_model is not None
    }


@app.post("/predict-disease")
async def predict_disease(file: UploadFile = File(...)):
    if disease_model is None:
        raise HTTPException(503, "Disease model missing; restore disease_model.keras")
    limit = 8 * 1024 * 1024
    image_data = await file.read(limit + 1)
    if len(image_data) > limit:
        raise HTTPException(413, "Select an image under 8 MB")
    return await run_in_threadpool(classify_image, image_data)


def classify_image(image_data):
    try:
        with Image.open(io.BytesIO(image_data)) as uploaded:
            if uploaded.width * uploaded.height > 24_000_000:
                raise HTTPException(413, "Select a photo under 24 megapixels")
            image = ImageOps.exif_transpose(uploaded).convert("RGB")
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError):
        raise HTTPException(422, "Select a readable leaf photo") from None
    image = image.resize((int(disease_model.input_shape[2]), int(disease_model.input_shape[1])), Image.Resampling.BILINEAR)
    image_array = np.asarray(image, dtype=np.float32)[None, ...]
    predictions = np.asarray(disease_model(image_array, training=False))[0]
    predicted_index = int(np.argmax(predictions))
    confidence = float(predictions[predicted_index])
    raw_label = class_names[predicted_index]
    heatmap = None
    try:
        from api.disease_explain import gradcam
        heatmap = gradcam(disease_model, image_array, image, predicted_index)
    except Exception as exc:
        print(f"Grad-CAM unavailable: {exc}")

    meta = disease_info.get(raw_label, {})
    crop_name = meta.get("crop", raw_label.split("___")[0].replace("_", " "))
    disease_display = meta.get("name", raw_label.replace("___", " - ").replace("_", " "))

    return {
        "crop": crop_name,
        "disease": raw_label,
        "display_name": disease_display,
        "confidence": round(confidence * 100, 2),
        "heatmap": heatmap
    }


@app.post("/predict-yield")
def predict_yield(req: YieldRequest):
    result = compute_hybrid_yield(
        crop_name=req.crop,
        farm_size_acres=req.farm_size_acres,
        state=req.state,
        season=req.season or "Kharif",
        temp_c=req.temperature_c,
        rain_mm=req.precipitation_mm,
        annual_rainfall_mm=req.annual_rainfall_mm
    )
    return {
        "crop": req.crop,
        "farm_size_acres": req.farm_size_acres,
        "state": req.state,
        "district": req.district,
        "yield_calculation": result
    }


@app.post("/recommend-crops-with-yield")
def recommend_crops_with_yield(req: RecommendationRequest):
    # Determine Season (auto-detect if omitted based on month)
    import datetime
    current_month = datetime.datetime.now().month
    active_season = req.season
    if not active_season:
        if 6 <= current_month <= 10:
            active_season = "Kharif"
        elif current_month in [11, 12, 1, 2, 3]:
            active_season = "Rabi"
        else:
            active_season = "Summer"

    from api.regional_signals import market_signals, district_key
    signals = market_signals(req.district)
    ml_probabilities = {}
    measured = [req.nitrogen, req.phosphorus, req.potassium, req.soil_ph,
                req.humidity, req.seasonal_rainfall_mm]
    if recommender_model is not None and all(v is not None for v in measured):
        try:
            sample = pd.DataFrame([dict(N=req.nitrogen, P=req.phosphorus, K=req.potassium,
                temperature=req.temperature_c, humidity=req.humidity, ph=req.soil_ph,
                rainfall=req.seasonal_rainfall_mm)])
            ml_probabilities = dict(zip((str(c).lower().strip() for c in recommender_model.classes_),
                                       recommender_model.predict_proba(sample)[0]))
        except Exception as e:
            print(f"Classifier prediction notice: {e}")

    # 2. Select and score candidate crops for the agro-climatic profile
    candidates = []
    for crop_key, profile in REGIONAL_CROP_PROFILES.items():
        # Check season match
        if active_season not in profile["seasons"] and "Whole Year" not in profile["seasons"]:
            continue

        # District preference score
        is_district_favored = district_key(req.district) in {district_key(d) for d in profile.get("districts_favored", [])}
        
        # Calculate hybrid yield using the Random Forest Regressor (crop_yield_model.joblib)
        yield_data = compute_hybrid_yield(
            crop_name=crop_key,
            farm_size_acres=req.farm_size_acres,
            state=req.state,
            season=active_season,
            temp_c=req.temperature_c,
            rain_mm=req.precipitation_mm,
            annual_rainfall_mm=req.annual_rainfall_mm
        )
        
        crop_match_key = {"Soyabean": "soybean", "Cotton(lint)": "cotton", "Arhar/Tur": "pigeonpeas", "Gram": "chickpea"}.get(crop_key, crop_key.lower())
        raw_prob = ml_probabilities.get(crop_match_key)
        lo, hi = profile["temp_opt"]
        distance = abs(req.temperature_c - (lo + hi) / 2) / ((hi - lo) / 2)
        temp_fit = max(0.0, 1.0 - 0.25 * distance) if distance <= 1 else max(0.0, 0.75 - 0.25 * (distance - 1))
        components = {"season": 1.0, "district_profile": 1.0 if is_district_favored else 0.5, "temperature": temp_fit}
        weights = {"season": 0, "district_profile": 55, "temperature": 45}
        if raw_prob is not None:
            components["soil_model"] = float(raw_prob)
            weights["soil_model"] = 30
        score = 100 * sum(components[k]*weights[k] for k in components)/sum(weights.values())
        signal = signals.get(crop_key, {"status": "Insufficient recent comparable prices"})
        candidates.append({
            "crop_name": profile["display_name"],
            "dataset_key": crop_key,
            "season": active_season,
            "notes": profile["notes"],
            "oversupply_risk": "Not measured",
            "suitability_score": round(score, 1),
            "score_components": components, "score_weights": weights,
            "market_signal": signal,
            "district_fit": "High" if is_district_favored else "Compatible",
            "model_score": round(float(raw_prob), 4) if raw_prob is not None else None,
            "yield": yield_data
        })

    # Prefer local profiles, then the classifier's ranking where available.
    candidates.sort(
        key=lambda c: c["suitability_score"],
        reverse=True
    )

    return {
        "location": {
            "locality": req.locality,
            "district": req.district,
            "state": req.state,
            "coordinates": f"{req.latitude:.4f}° N, {req.longitude:.4f}° E"
        },
        "weather": {
            "temperature_c": req.temperature_c,
            "precipitation_mm": req.precipitation_mm,
            "season": active_season
        },
        "farm_size_acres": req.farm_size_acres,
        "total_crops_suggested": len(candidates),
        "recommendation_basis": "Season eligibility filter; illustrative regional profile and temperature fit ranking. Soil is not assessed without measurements. Market prices are not demand or oversupply measurements.",
        "crops": candidates
    }


@app.get("/download-apk")
def download_apk():
    apk_path = "C:/Users/ankur/kissan-yatra/app-release.apk"
    if os.path.exists(apk_path):
        return FileResponse(
            path=apk_path,
            filename="KisanYantra.apk",
            media_type="application/vnd.android.package-archive"
        )
    return {"status": "building", "message": "APK compilation in progress. Please refresh in a moment."}



if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
from api.upgrades import register
register(app, disease_info)

from api.speech import register_speech
register_speech(app)

from api.market import register_market
register_market(app)

from api.agricultural_db import register_agriculture
register_agriculture(app)
