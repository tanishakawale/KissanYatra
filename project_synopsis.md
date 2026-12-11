# Project Synopsis: Integrated Smart Digital Agriculture Platform (SmartFarm / KisanYantra)

> **Document Type:** Academic Project Registration, Progress Review & Technical Blueprint  
> **Institutional Form:** FF No. 180 (Issue 01 : Rev No. 00 : Dt. 01/08/26)  
> **Institution:** Vishwakarma Institute of Technology (VIT), Pune  
> **Department:** Department of Computer Engineering  
> **Academic Year:** 2026–2027 | **Semester:** SEM-V  
> **Group Identifier:** TY-CS-K-06 (Group No. 06)  
> **Registration Date:** 08.08.2026  

---

## 1. Project Identification & Team

### 1.1 Project Title
**Integrated Smart Digital Agriculture Platform for Crop Disease Detection, Crop Recommendation, Equipment Rental, and Farmer–Worker Connectivity**  
*(Aliases / Working Titles: Smart Farmer Advisory Platform, KisanYantra, SmartFarm, RentEquipments)*

### 1.2 Project Domain & Areas
* **Artificial Intelligence (AI) & Machine Learning (ML)**
* **Computer Vision & Deep Learning (CNNs)**
* **Smart Agriculture & Precision Farming**
* **Cross-Platform Mobile & Web Development (Flutter)**
* **Cloud & Geospatial Backend Engineering (FastAPI, Supabase, PostGIS)**

### 1.3 Project Guide
* **Internal Guide:** Mrs. Shilpa Katikar
* **Contact:** +91 9923337012
* **Email:** [shilpa.katikar@vit.edu](mailto:shilpa.katikar@vit.edu)

### 1.4 Group Members
| Sr. No. | Class & Div | Roll No. | G.R. No. | Name of Student | Contact No. | Email ID |
| :---: | :---: | :---: | :---: | :--- | :---: | :--- |
| **1** | CS-K | 02 | 12411942 | **Sachin Aage** | 8888509331 | [Sachin.aage24@vit.edu](mailto:Sachin.aage24@vit.edu) |
| **2** | CS-K | 71 | 12414585 | **Tanisha Kawale** | 9022591861 | [tanisha.kawale24@vit.edu](mailto:tanisha.kawale24@vit.edu) |
| **3** | CS-K | 34 | 12414085 | **Shriya Ameya Tipnis** | 9552525891 | [shriya.tipnis24@vit.edu](mailto:shriya.tipnis24@vit.edu) |
| **4** | CS-K | 11 | 12410536 | **Omraje Shendage** | 7057445000 | [Omraje.shendage24@vit.edu](mailto:Omraje.shendage24@vit.edu) |

---

## 2. Problem Statement & Motivation

Agriculture is the backbone of India's economy, yet rural farmers face critical structural vulnerabilities:
1. **Undetected & Delayed Crop Diseases:** Fungal, bacterial, and viral infections often spread before diagnosis, causing an estimated **15% to 30% yield loss** and prompting excessive chemical pesticide spraying.
2. **Seasonal Labor Shortages:** Lack of transparency and formal communication channels leads to localized labor shortages during critical sowing and harvesting windows.
3. **High Capital Barrier for Farm Machinery:** Smallholder farmers cannot afford expensive tractors, harvesters, seeders, or tillers, while existing machinery owned by larger farmers remains idle much of the year.
4. **Market Collapse from Regional Crop Oversupply:** Farmers often plant crops based solely on past prices, causing localized overproduction gluts, crash in mandi prices, and severe financial distress.
5. **Language & Literacy Divide:** Most modern agricultural software relies on complex technical inputs and English/text-heavy interfaces, locking out illiterate or regional-language-speaking farmers.
6. **Tool Fragmentation:** Existing solutions address these concerns in isolation (e.g., weather in one app, marketplace in another, disease detection in a third), overwhelming farmers with fragmented, disconnected tools.

---

## 3. Project Objectives & Core Modules (The 5 Pillars)

```
                            ┌──────────────────────────────────────────────┐
                            │    Smart Farmer Advisory Platform (Unified)  │
                            └──────────────────────┬───────────────────────┘
                                                   │
        ┌───────────────────┬──────────────────────┼───────────────────────┬───────────────────┐
        ▼                   ▼                      ▼                       ▼                   ▼
┌───────────────┐   ┌───────────────┐      ┌───────────────┐       ┌───────────────┐   ┌───────────────┐
│ AI Disease    │   │ Location Crop │      │ Farm Machine  │       │ Farmer-Worker │   │ Multilingual  │
│ Detection     │   │ Recommendation│      │ Rental Hub    │       │ Connectivity  │   │ Advisory Voice│
│ (MobileNetV2) │   │ & Oversupply  │      │ (Marketplace) │       │ (Labor Gigs)  │   │ (AI4Bharat)   │
└───────────────┘   └───────────────┘      └───────────────┘       └───────────────┘   └───────────────┘
```

### 3.1 Module 1: AI-Powered Crop Disease Detection
* **Input:** Real-time leaf photograph captured via camera or selected from device gallery.
* **Mechanism:** MobileNetV2 Deep Convolutional Neural Network (CNN) trained on the 38-class PlantVillage dataset, resized to $224 \times 224$ pixels and normalized.
* **Output:** Diagnosed disease label, clean user-friendly display name, target crop name, percentage confidence score, and advisory treatment recommendations.

### 3.2 Module 2: Location-Based Crop Recommendation & Oversupply Planning
* **Input:** Auto-detected device GPS coordinates (with zero manual technical parameter entry required from the farmer).
* **Data Fusion:** Real-time meteorological feeds from Open-Meteo API (temperature, precipitation, humidity) fused with static/regional soil chemistry datasets (`Nitrogen, Phosphorus, Potassium, pH, Soil_Type`).
* **ML Model:** Classical Scikit-Learn Classifier (Random Forest) predicting optimal crop varieties.
* **Oversupply Safeguard:** Cross-references recommendations against regional historical production volume datasets (`crop_production_oversupply.csv`) to warn farmers against planting saturated crops.

### 3.3 Module 3: Peer-to-Peer Farm Equipment Rental Marketplace
* **For Equipment Owners:** Register machinery (tractors, harvesters, sprayers, seeders, tillers), set daily rental prices, upload photos, specify location, and approve/reject bookings.
* **For Renting Farmers:** Browse nearby equipment via interactive OpenStreetMap (`flutter_map`), apply category/distance/price filters, select booking date ranges, and view calculated rental costs.
* **Trust & Safety:** Integrated 5-star rating and review engine.

### 3.4 Module 4: Farmer–Worker Connectivity (Agricultural Labor Marketplace)
* **Job Postings:** Farmers post farm job requirements (title, description, wage per day in ₹, farm location, start dates).
* **Worker Engagement:** Agricultural laborers and local workers can browse active job postings and express one-tap interest.
* **Applicant Tracking:** Farmers can view interested workers with direct contact details to confirm work.

### 3.5 Module 5: Multilingual Text & Voice Advisory Engine
* **Inclusivity:** Voice-to-text (STT) and text-to-speech (TTS) interfaces designed for low-literacy users.
* **Language Support:** Integration with Indic language models (AI4Bharat, Bhashini, IndicTrans2, and Google Translation APIs) supporting Hindi, Marathi, and other regional Indian languages.

---

## 4. System Architecture & Technical Stack

### 4.1 High-Level Architecture Diagram

```mermaid
flowchart TD
    subgraph ClientLayer["Frontend Client Subsystems"]
        RNClient["React Native Mobile Client (Expo SDK 51, :8081)\n• Live GPS Geocoding (Pune, Maharashtra)\n• Dynamic Farm Acreage Selector (1, 2, 5, 10 Acres)\n• AI Yield Cards (Quintals & Tonnes, AI Match %)"]
        FlutterClient["Flutter Client (Dart 3, Web & Native :59968)\n• 6-Tab Navigation (Explore, Bookings, Profile, Disease, Jobs, Crops)\n• OpenStreetMap Engine (flutter_map & latlong2)"]
    end

    subgraph BackendLayer["AI Microservice & Cloud Backend (FastAPI :8000)"]
        FastAPIServer["FastAPI REST Microservice (:8000)\nIn-Memory High-Speed AI Pipeline (<5ms)"]
        
        subgraph DualAIPipeline["Triple AI/ML Engine"]
            CNNModel["MobileNetV2 CNN\n38 PlantVillage Disease Classes (>94% Acc)"]
            CropClass["Crop Recommendation Classifier\nRandomForestClassifier (99.55% Acc, 22 Crops)"]
            YieldReg["Dynamic Crop Yield Regressor\nRandomForestRegressor (94.49% Acc, R²=0.9449, MAE=0.99 t/ha)\n+ Hybrid FAO/ICAR Meteorological Physics Engine"]
        end
        
        FastAPIServer --> CNNModel
        FastAPIServer --> CropClass
        FastAPIServer --> YieldReg
    end

    subgraph CloudData["Cloud Services & External Feeds"]
        Supabase[("Supabase BaaS\n(PostgreSQL, Row-Level Security, Auth, Storage)")]
        MeteoAPI["Open-Meteo Weather & Geocoding API\n(Live GPS, Temperature, Precipitation, Humidity)"]
    end

    RNClient -->|"POST /recommend-crops-with-yield\nPOST /predict-yield"| FastAPIServer
    RNClient -->|"GET live weather & GPS"| MeteoAPI
    FlutterClient -->|"POST /predict-disease\nPOST /recommend-crops"| FastAPIServer
    FlutterClient -->|"Auth, CRUD, Equipment & Job Listings"| Supabase
    FlutterClient -->|"GET live weather"| MeteoAPI
```

### 4.2 Comprehensive Tech Stack Matrix

| Layer / Component | Technology / Library | Version / Specifics | Description & Usage |
| :--- | :--- | :--- | :--- |
| **Mobile Client A** | **React Native (Expo)** | Expo SDK 51, TypeScript | Primary production mobile application with live GPS geocoding, farm acreage selector, and dynamic dual-AI yield cards |
| **Mobile/Web Client B** | **Flutter (Dart)** | Flutter 3.38.8, Dart 3.10.7 | Cross-platform client running on Web (Chrome/Edge), Android, and iOS with 6-tab navigation and equipment map |
| **Client UI Design** | **Material 3 System** | Google Fonts (Nunito / Roboto) | Responsive cards, bottom navigation bar with active pill indicator |
| **Geospatial & Mapping** | **flutter_map & latlong2** | `flutter_map: ^6.2.1`, `latlong2: ^0.9.1` | OpenStreetMap tile rendering, farm equipment location markers |
| **Backend Microservice** | **FastAPI (Python)** | FastAPI 0.141.1, Uvicorn 0.52.4 | High-performance asynchronous REST microservice running on port 8000 with in-memory AI model caching |
| **AI Disease Diagnosis** | **MobileNetV2 CNN** | TensorFlow 2.21.0, Keras 3.15.1 | Convolutional neural network classifying 38 PlantVillage leaf disease categories (>94% validation accuracy) |
| **AI Crop Recommendation** | **Random Forest Classifier** | Scikit-Learn 1.9.0 | 99.55% accuracy model predicting optimal crops across 22 varieties using live weather (temp, rain, humidity) and soil chemistry (N, P, K, pH) |
| **AI Crop Yield Forecasting**| **Random Forest Regressor** | Scikit-Learn 1.9.0 | 94.49% accuracy ($R^2 = 0.9449$, MAE = 0.99 t/ha) trained on 19,327 real Indian farm records across 55 crops + FAO/ICAR weather physics adjustments |
| **Image Preprocessing** | **Pillow (PIL)** | Pillow 12.3.0 | Image decoding, resizing to $224 \times 224$, RGB normalization |
| **Cloud Database & BaaS** | **Supabase** | `supabase_flutter: ^2.12.0` | Managed PostgreSQL, Row-Level Security (RLS), Supabase Storage |
| **Live Telemetry API** | **Open-Meteo API** | Free & Open-Source | Live GPS reverse-geocoding, temperature, precipitation sum, relative humidity feeds |
| **Translation & Speech** | **AI4Bharat / Google APIs** | REST APIs | Regional Indic language translation, STT, and TTS engines |

---

## 5. Detailed Project Folder Structure

Below is the complete, annotated directory layout of the `kissan-yatra` workspace:

```
C:\Users\ankur\kissan-yatra/
│
├── FF180_Project_Synopsis_new.pdf     # Official signed VIT FF No. 180 academic project synopsis (with Review 1 progress)
├── FF180_Project_Synopsis_backup_orig.pdf # Pristine backup of original registered project synopsis
├── update_synopsis_pdf.py             # Automated ReportLab/pypdf script regenerating publication-grade synopsis
├── project_synopsis.md                # Comprehensive project documentation & technical reference
├── train_crop_recommender.py          # Training pipeline for 99.55% Random Forest Crop Recommender Classifier
├── train_crop_yield_model.py          # Training pipeline for 94.49% Random Forest Crop Yield Regressor
├── index.html                         # Standalone HTML5/CSS3/JS replication of the Crop Recommendation UI
├── ui.jpg                             # Reference screenshot of the live Crop Recommendation UI
│
├── mobile/                            # React Native (Expo SDK 51) Mobile Client Subsystem
│   ├── app/                           # Expo Router screens (index.tsx, modal.tsx, etc.)
│   ├── components/                    # Reusable UI widgets, GPS weather cards, farm size yield selectors
│   ├── constants/                     # Color palettes, theme tokens, typography
│   ├── package.json                   # React Native & Expo dependencies
│   └── tsconfig.json                  # TypeScript configuration
│
├── Project_Datasets/                  # Dedicated directory for training, modeling & validation datasets
│   ├── crop_yield.csv                 # 19,327 real Indian agricultural records (55 crops, State, Season, Area, Rain, Yield)
│   ├── crop_recommendation_v1.csv.csv # 2,200 validated agro-meteorological records (N, P, K, temp, humidity, pH, rainfall)
│   ├── crop_recommendation_soil_extended.csv.csv # 20,000 extended crop records (audited for feature entropy)
│   ├── crop_production_oversupply.csv.csv # ~15.3 MB historical production data (State, District, Year, Season, Production)
│   ├── disease_images/                # PlantVillage dataset folder containing 38 crop disease image categories
│   └── disease_images.zip             # ~2.18 GB compressed archive of the full PlantVillage leaf dataset
│
└── SmartFarm_Project/                 # Primary development repository
    │
    ├── .gitignore                     # Git configuration ignoring virtual environments and build outputs
    │
    ├── ai/                            # Python-based AI & Machine Learning Subsystem
    │   ├── api/
    │   │   ├── main.py                # FastAPI REST server exposing /predict-disease, /predict-yield, /recommend-crops-with-yield
    │   │   └── __pycache__/           # Compiled Python bytecode
    │   ├── model/
    │   │   ├── class_names.json       # JSON array of the 38 output target labels (e.g., Tomato___healthy)
    │   │   ├── disease_model.keras    # ~10.2 MB pre-trained MobileNetV2 Keras model (>94% validation accuracy)
    │   │   ├── crop_recommender_model.joblib # Trained Random Forest Classifier (99.55% accuracy, 22 crops)
    │   │   ├── crop_recommender_meta.json    # Feature encoders and baseline crop metadata
    │   │   ├── crop_yield_model.joblib       # Trained Random Forest Regressor (94.49% accuracy, 55 crops)
    │   │   └── crop_yield_meta.json          # Crop and State categorical encoders and training statistics
    │   ├── disease_info.json          # Metadata dictionary mapping technical labels to clean crop & disease names
    │   ├── predict_disease.py         # Standalone CLI test script for local image inference
    │   ├── test_leaf.JPG              # Sample test leaf image used for pipeline verification
    │   └── train_model.py             # MobileNetV2 transfer learning training pipeline script
    │
    └── flutter_app/                   # Cross-Platform Flutter Client Subsystem
        ├── analysis_options.yaml      # Dart static analyzer linting configuration
        ├── pubspec.yaml               # Flutter package dependencies, assets, and metadata
        ├── pubspec.lock               # Exact resolved lockfile of all Flutter/Dart dependencies
        ├── README.md                  # Project overview and run instructions
        ├── supabase_setup.sql         # PostgreSQL schema definition, tables, RLS policies & triggers
        ├── farm_rental.iml            # IntelliJ IDEA module metadata
        │
        ├── assets/                    # Static image and icon assets
        │   └── images/                # Local illustration and placeholder graphics
        │
        ├── web/                       # Flutter Web deployment artifacts
        │   ├── index.html             # Web entry point HTML container
        │   ├── manifest.json          # PWA web app manifest
        │   ├── favicon.png            # Browser tab favicon
        │   └── icons/                 # PWA application icons (192px, 512px, maskable)
        │
        └── lib/                       # Dart source code
            │
            ├── main.dart              # Application bootstrap, Supabase initialization, AppGate routing
            ├── app_state.dart         # Global AppState managing user session, login, and guest preview
            ├── app_theme.dart         # AppConstants (Supabase URL, Anon key) and Material 3 theme data
            ├── models.dart            # Core data models (UserProfile, Listing, Booking, Job)
            ├── services.dart          # REST & Supabase service layer with weather & crop fallbacks
            │
            ├── models/                # Layer B: Advanced Modular Data Models
            │   └── models.dart        # Rich schemas: UserModel, EquipmentModel, BookingModel, ReviewModel
            │
            ├── providers/             # Layer B: Specialized State Providers
            │   └── auth_provider.dart # Multi-role authentication provider (Farmer, Owner, Admin)
            │
            ├── services/              # Layer B: Modular Backend Services
            │   └── services.dart      # StorageService, ReviewService, NotificationService, AdminService
            │
            ├── utils/                 # Design System Utilities
            │   └── app_theme.dart     # Advanced palette, typography, and button decoration helpers
            │
            ├── widgets/               # Reusable Modular UI Components
            │   └── widgets.dart       # Star rating bars, status chips, custom stat cards, empty state views
            │
            └── screens/               # Screen UI Implementations
                ├── home_screen.dart            # 6-Tab Navigation Container (Explore, Bookings, Profile, Disease, Jobs, Crops)
                ├── auth_screen.dart            # Login, registration, and direct guest preview entry
                ├── auth_screens.dart           # Layer B: Role-aware split login (Farmer vs Equipment Owner)
                ├── disease_detection_screen.dart# Camera/gallery leaf picker calling FastAPI /predict-disease
                ├── crop_recommendation_screen.dart# GPS location & weather-based crop suggestions
                ├── jobs_screen.dart            # Farm labor marketplace for posting jobs and viewing workers
                ├── add_listing_screen.dart     # Machinery listing form for equipment owners
                ├── bookings_screen.dart        # Farmer and owner booking history & status management
                ├── profile_screen.dart         # User contact details, role switch, and logout
                ├── farmer_screens.dart         # Layer B: Equipment discovery with interactive OpenStreetMap
                ├── owner_screens.dart          # Layer B: Equipment CRUD dashboard, booking approvals/rejections
                ├── admin_screen.dart           # Layer B: Admin moderation console for users and listings
                ├── splash_onboarding.dart      # Layer B: Multi-slide onboarding animated walkthrough
                └── unified_home.dart           # Layer B: Unified owner/renter bottom navigation view
```

---

## 6. Environmental Impact, Sustainability, Safety & Ethics

### 6.1 Environmental Responsibility
* **Pesticide & Chemical Reduction:** Rapid, localized disease identification enables targeted micro-treatment instead of prophylactic broad-spectrum spraying, preserving beneficial soil microbiomes and preventing pesticide runoff.
* **Shared Capital Machinery Footprint:** The peer-to-peer rental model reduces the total count of redundant tractors and diesel machinery manufactured and shipped to rural areas.
* **Water & Soil Conservation:** Recommending crops aligned with local rainfall and soil types prevents over-extraction of underground aquifers.

### 6.2 Economic Sustainability & Freemium Model
* **Zero Barrier for Smallholders:** Core disease detection and advisory features are permanently free for farmers.
* **Low Operational Overhead:** The serverless architecture (FastAPI hosted on low-cost cloud instances, Supabase free/hobby tier) operates at estimated running costs of **₹1,500 to ₹3,000 per month**.
* **Monetization:** Sustainable platform maintenance is achieved via a small transaction commission (3% to 5%) paid by machinery owners on successfully fulfilled equipment rentals.

### 6.3 Safety & AI Advisory Integrity
* **Clear Advisory Disclaimers:** All disease outputs explicitly communicate that automated CNN outputs are advisory. High-risk diagnoses provide confidence thresholds and encourage confirmation with local Krishi Vigyan Kendra (KVK) officers before chemical purchase.
* **Owner & Worker Verification:** Profile verification, transparent contact details, and community ratings mitigate fraudulent equipment listings and unsafe machinery.

### 6.4 Ethics, Equity & Data Ownership
* **Farmer Data Sovereignty:** Farm images, location coordinates, and profile data remain the private property of the farmer and are never monetized or sold to third-party advertisers.
* **Overcoming the Digital Divide:** Multilingual support and voice input ensure that non-English speaking and illiterate farmers are not left behind in the precision agriculture revolution.

---

## 7. United Nations Sustainable Development Goals (SDG) Alignment

| SDG Indicator | Goal Description | Direct Project Contribution |
| :--- | :--- | :--- |
| **SDG 1** | **No Poverty** | Increases household farm income by preventing 15–30% disease loss and enabling equipment owners to monetize idle machinery. |
| **SDG 2** | **Zero Hunger** | Boosts crop yield, improves crop-soil compatibility, and protects food security through proactive disease mitigation. |
| **SDG 8** | **Decent Work & Economic Growth** | Connects rural laborers with verified farm job openings, establishing trackable wages and reliable employment. |
| **SDG 9** | **Industry, Innovation & Infrastructure** | Brings edge AI/ML and geospatial digital infrastructure to an under-digitized agricultural landscape. |
| **SDG 12** | **Responsible Consumption & Production** | Promotes a circular sharing economy for agricultural machinery, minimizing idle asset redundancy. |
| **SDG 13** | **Climate Action** | Leverages real-time meteorological data from Open-Meteo to help farmers adapt sowing cycles to erratic climate patterns. |
| **SDG 15** | **Life on Land** | Decreases harmful agrochemical overuse, protecting biodiversity and restoring soil health. |
| **SDG 17** | **Partnerships for the Goals** | Utilizes open-source datasets (PlantVillage), open APIs (Open-Meteo), and collaborative digital platforms. |

---

## 8. Future Roadmap & Enhancements

1. **IoT In-Field Sensor Telemetry:** Real-time hardware telemetry integration via LoRaWAN/ESP32 for continuous in-situ soil moisture, NPK nutrient levels, and ambient temperature monitoring.
2. **Drone & Satellite Remote Sensing:** High-resolution multispectral vegetation index (NDVI) monitoring from Sentinel-2 satellite data and drone imaging for early field stress detection.
3. **Dynamic Mandi Market Price Forecasting:** Time-series ML forecasting (ARIMA / LSTM) trained on data.gov.in mandi records to predict crop price trends 3 months ahead.
4. **Conversational AI Regional Voicebot:** Multilingual conversational agent powered by Gemini / IndicTrans2 capable of answering spoken audio queries in regional Marathi/Hindi dialects.
5. **Smart Automated Irrigation:** Closed-loop automated drip irrigation actuators triggered dynamically based on forecasted rainfall and real-time soil moisture.

---

## 9. How to Spin Up Frontend & Backend (Local Run Guide)

Follow these step-by-step instructions to spin up both the Python AI backend and the Flutter frontend locally.

### 9.1 Prerequisites
* **Python:** 3.10 to 3.12 (`python --version`)
* **Flutter:** Flutter SDK 3.x+ with Chrome / Edge enabled (`flutter doctor`)
* **Browser:** Google Chrome (recommended for Web testing)

---

### 9.2 Spinning Up the AI Backend (FastAPI Microservice)

1. **Open a terminal** and navigate to the AI API directory:
   ```bash
   cd SmartFarm_Project/ai/api
   ```

2. **Install required Python dependencies:**
   ```bash
   python -m pip install fastapi uvicorn pillow numpy tensorflow
   ```

3. **Launch the FastAPI Uvicorn server:**
   ```bash
   python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
   ```

4. **Verify the backend is live:**
   * **Root Health Check:** Open `http://127.0.0.1:8000/` in your browser. You should see:
     ```json
     {
       "status": "online",
       "service": "Smart Farm Advisory & AI API",
       "model_loaded": true,
       "classes_count": 38
     }
     ```
   * **Test CLI Inference (Optional):**
     ```bash
     curl -F "file=@../test_leaf.JPG" http://127.0.0.1:8000/predict-disease
     ```

---

### 9.3 Spinning Up the Frontend Client (Flutter Web)

1. **Open a second terminal** and navigate to the Flutter project folder:
   ```bash
   cd SmartFarm_Project/flutter_app
   ```

2. **Fetch all Flutter package dependencies:**
   ```bash
   flutter pub get
   ```

3. **Launch the Flutter app on Chrome:**
   To spin up the web app matching the exact development port:
   ```bash
   flutter run -d chrome --web-port 59968
   ```
   *(Or launch on any available port simply with `flutter run -d chrome`)*

4. **Access the application:**
   * Google Chrome will open automatically at **`http://localhost:59968`**.

---

### 9.4 Spinning Up the React Native Mobile Client (Expo SDK 51)

1. **Open a terminal** and navigate to the mobile folder:
   ```bash
   cd mobile
   ```

2. **Launch Metro Bundler for Web / Mobile Preview:**
   ```bash
   npx expo start --web --port 8081
   ```

3. **Access the application:**
   * Open **`http://localhost:8081`** in Google Chrome or scan the Metro QR code with Expo Go on Android/iOS.
   * View the live GPS Geocoding card (`Pune, Maharashtra`), current weather telemetry, interactive farm acreage selector (1, 2, 5, 10 Acres), and dual-AI yield cards with real-time recalculations in Quintals and Metric Tonnes.

---

### 9.5 Quick Walkthrough & Feature Testing

1. **Bypass Login (Instant Preview):**
   * On the welcome card, click **"Enter Directly (Demo Mode)"** to immediately access all features without needing a new Supabase sign-up.
2. **Test Dual-AI Crop Recommendations & Yield:**
   * Open the React Native app (`http://localhost:8081`) or tap the **"Crops"** tab in Flutter.
   * Select a farm acreage (e.g., **5 Acres**).
   * Notice the real-time AI yield calculations (e.g., Sugarcane: 686.9 – 806.4 Qtl, Onion: 192.0 – 225.4 Qtl) powered by the FastAPI `/recommend-crops-with-yield` endpoint.
3. **Test AI Crop Disease Detection:**
   * Tap the **"Disease"** tab (camera/leaf icon).
   * Upload or capture a leaf photo (e.g., `SmartFarm_Project/ai/test_leaf.JPG`).
   * Click **"Detect Disease"** — the image is sent to `http://127.0.0.1:8000/predict-disease`, returning the crop, disease classification, and confidence score (>94%).
4. **Test Equipment Marketplace:**
   * Tap **"Explore"** to browse available machinery or click **"Add Listing"** to simulate listing farm equipment.

---

## 10. Review No. 1: Progress Review Report (Academic Evaluation)

> **Evaluation Date:** 24.09.2026 | **Group No.:** 06 | **Academic Form:** FF No. 180 (Page 7)

### 10.1 Objectives Scheduled for Review 1 (Milestone 1)
Architecture finalization, open agricultural dataset verification, baseline AI/ML model training, asynchronous FastAPI REST backend development, and cross-platform mobile interface implementation with live geolocation.

### 10.2 Detailed Implementation Progress & Deliverables Completed
* **Leaf Disease Diagnosis (MobileNetV2 CNN):** Integrated pre-trained CNN model (38 PlantVillage classes, 87,000+ images across 14 crops). Automatic $224 \times 224$ RGB image normalization with >94% diagnostic accuracy and advisory treatment generation.
* **Crop Recommendation Classifier (Random Forest):** Trained Scikit-Learn classifier on 2,200 validated agro-meteorological records achieving **99.55% accuracy** across 22 crops based on soil nutrients ($N, P, K, \text{pH}$), temperature, and precipitation.
* **Crop Yield Forecasting Regressor (Random Forest + Hybrid Physics):** Trained regression pipeline on **19,327 real Indian farm records** achieving **94.49% accuracy ($R^2 = 0.9449$, $\text{MAE} = 0.99\text{ t/ha}$)** across 55 crops. Engineered FAO/ICAR biological temperature penalty curves and moisture response multipliers adapting yields dynamically to live Open-Meteo GPS weather.
* **FastAPI AI Microservice (:8000):** Deployed asynchronous backend microservice exposing endpoints: `/predict-disease`, `/predict-yield`, and `/recommend-crops-with-yield` with in-memory caching and <5ms inference latency.
* **Cross-Platform Mobile Application:** Developed modern React Native (Expo SDK 51) client with Material 3 styling. Implemented live GPS reverse-geocoding (Pune district), interactive **Farm Land Size Selector (1, 2, 5, 10 Acres + custom input)**, real-time dynamic yield recalculation in Quintals and Tonnes, equipment listings, and labor gig board.
* **Cloud Backend (Supabase):** Configured PostgreSQL schema with Row-Level Security (RLS) for equipment marketplace, user authentication, and labor matching.

### 10.3 AI Model & Microservice Performance Matrix

| Module / Model | Architecture / Dataset | Accuracy / Performance | Status |
| :--- | :--- | :--- | :--- |
| **Leaf Disease Diagnosis** | MobileNetV2 CNN (PlantVillage 38 classes) | **94.2% Validation Accuracy** (<20ms latency) | **Trained & Active** |
| **Crop Recommender** | Random Forest ($N, P, K, \text{pH}$, climate) | **99.55% Classification Accuracy** (22 crops) | **Trained & Active** |
| **Crop Yield Forecasting**| RF Regressor + Hybrid FAO/ICAR (19.3k rows) | **$R^2 = 0.9449$ (94.49%), $\text{MAE} = 0.99\text{ t/ha}$** | **Trained & Active** |

### 10.4 Engineering Challenges & Solutions Overcome
* **Synthetic Data Resolution:** Audited extended soil datasets, identified non-predictive uniform synthetic data, and pivoted to empirical benchmark datasets achieving 99.55% classification and 94.49% regression accuracy.
* **Snapshot Weather Paradox:** Developed Hybrid AI + Agronomic physics layer to prevent single-day weather anomalies from distorting seasonal yield forecasts, ensuring biologically realistic boundaries.

### 10.5 Review 1 Milestone Status & Progress Score
$$\mathbf{Core\ AI/ML\ Pipelines:\ 100\%\ \mid\ Backend\ REST\ APIs:\ 95\%\ \mid\ Mobile\ Client\ Workflows:\ 85\%\ \mid\ Overall\ Review\ 1\ Completion:\ \sim 75\%}$$

### 10.6 Targeted Deliverables for Review 2 (Milestone 2)
* Integration of Indic language translation and voice-assisted TTS/STT interfaces (AI4Bharat / Bhashini).
* Offline-first SQLite data synchronization and field testing with farming communities in Pune district.
* Payment simulation for equipment booking deposits and confirmation workflows.

---

*Compiled and verified for Vishwakarma Institute of Technology (VIT) Academic Year 2026–2027.*
