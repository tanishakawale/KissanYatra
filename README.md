# Kissan Yatra

Kissan Yatra gives farmers in Maharashtra one place to check mandi prices, assess crop options, review a leaf photo, ask agricultural questions, rent equipment and find farm work. The active application is built with Expo and FastAPI.

| Area | What the application offers |
| --- | --- |
| Market | Search Maharashtra crops and districts, compare two mandi listings, view reported prices and see a seven-day forecast when the data supports one |
| Farm assistant | English, Hindi and Marathi answers, ICAR references for relevant topics, and browser dictation and playback |
| Crop planning | Regional crop profiles, weather, crop recommendations and estimated yield |
| Leaf screening | Predictions for 38 PlantVillage classes with an original-image and Grad-CAM comparison |
| Marketplace | Supabase accounts, profiles, equipment listings, booking requests, jobs and worker interest |

## Start on Windows

Install Python 3.13 and Node.js. In PowerShell, run:

```powershell
.\Start-KissanYatra.ps1 -SeedMarket
```

Open [Expo web](http://localhost:8081) and use guest mode for advisory screens. The first run installs dependencies and imports a public market archive. Append `-WithDiseaseModel` to install TensorFlow for leaf screening. TensorFlow requires several GB of working disk space during installation. If Python 3.13 is available through Anaconda, pass `-Python C:\path\to\python.exe`.

- Copy [the mobile example](mobile/.env.example) to `mobile/.env.local` and set your Supabase project URL and publishable or anon key to enable accounts, listings, bookings and jobs. Keep service-role credentials server-side.
- Copy [the API example](SmartFarm_Project/ai/.env.example) to `SmartFarm_Project/ai/.env` and set a Gemini free-tier project key to enable the assistant.
- Set a data.gov.in key in the same backend file and add `-RefreshMarket` for the current OGD snapshot. To accumulate daily history, run `python refresh_market.py` daily using your existing job scheduler. The refresh can be limited with `--crop` and `--district`.
- For a native development build, point `EXPO_PUBLIC_AI_API_URL` at the Windows machine's LAN address and start Uvicorn on the corresponding interface. Voice uses browser APIs and requires Chrome or Edge with microphone permission.

## Architecture

```mermaid
flowchart LR
  A[Expo app] --> B[FastAPI]
  A --> C[Supabase Auth and Postgres]
  A --> Weather[Weather provider]
  G[AGMARKNET daily snapshot and historical archives] --> R[Refresh and validate]
  R --> S[(SQLite price history)]
  B --> S
  S --> F[Rolling market backtest]
  B --> K[Keras leaf classifier and Grad-CAM]
  B --> RF[scikit-learn crop and yield models]
  B --> I[ICAR reference lookup]
  I --> M[Gemini]
  B --> V[Browser and Edge speech services]
```

The Market tab reads indexed local reports. The importer preserves the published crop, district, mandi, variety, grade and date, checks price order and units, rejects livestock rows and quarantines conflicting daily prices. Refreshing an empty or failed upstream response leaves existing records available. An official CSV export in rupees per quintal can be loaded with `python refresh_market.py --csv path\to\prices.csv`.

## Models and data

- **Market.** AGMARKNET reports wholesale modal prices in rupees per quintal. The data.gov.in feed provides snapshots. Historical backfill uses official exports or the attributed public Parquet mirror. The backtest compares last reported price, recent median and a damped trend using calendar-day rolling origins. Earlier targets tune the choice, later targets estimate horizon-specific error ranges, and the last targets measure MAE and RMSE. Series require 55 observations within 180 days, usable calibration errors and a report within three days. Missing dates are left as gaps in the input. [OGD catalogue](https://data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi) · [AGMARKNET reporting units](https://www.agmarknet.gov.in/DailyDataEntry/Docs/SOP_DEO.pdf#page=6) · [Historical mirror](https://huggingface.co/datasets/DHIVAKARNAIDUSUNKARI/mandi-india-daily-prices-2001-2026)
- **Disease.** The MobileNetV2 classifier was trained on the color PlantVillage dataset. Inference uses RGB inputs at 224 × 224 and the model's built-in normalization. Grad-CAM differentiates the predicted class logit through the saved head and spatial backbone. [PlantVillage dataset](https://github.com/spMohanty/PlantVillage-Dataset)
- **Recommendation.** The bundled random forest ranks supported crops from soil and climate inputs. The app also uses local crop profiles and estimated soil values where measurements are unavailable. The original 2,200-row dataset is included in the workspace as `crop_recommendation_v1.csv.csv`.
- **Yield.** The bundled random forest uses crop, season, state, area, annual rainfall and input estimates. The app applies additional regional and weather rules. `crop_yield.csv` carries the historical training columns. The original repository supplies the two tabular CSVs without upstream provenance metadata.
- **Oversupply.** The app preserves regional profile flags. These are qualitative assessments from the local profile data. The existing oversupply CSV has no verified connection to the live screen.

## API

Interactive documentation is available at [FastAPI Swagger](http://127.0.0.1:8000/docs).

| Method | Endpoint | Request |
| --- | --- | --- |
| GET | `/health` | Model readiness |
| GET | `/market-series` | Optional `crop`, `district`, `offset` |
| POST | `/market-forecast` | Five-part `series` identifier from the catalogue |
| POST | `/price-forecast` | Lists of `dates` and `prices`, optional `horizon` |
| POST | `/assistant` | `question` and `language` (`en`, `hi`, `mr`) |
| POST | `/speech` | `text` and `language`. Returns MP3 |
| POST | `/predict-disease` | Multipart `file` up to 8 MB |
| POST | `/predict-yield` | Crop, acreage, state, season and weather |
| POST | `/recommend-crops-with-yield` | Location, acreage and weather |

## Verification

Run from `SmartFarm_Project/ai` after activating the Python environment:

```powershell
python -m unittest -v test_workflows
python evaluate_models.py
python evaluate_market.py --as-of 2026-04-20
```

The market backtest used Maharashtra observations from 23 October 2025 through 20 April 2026. Import the [2025](https://huggingface.co/datasets/DHIVAKARNAIDUSUNKARI/mandi-india-daily-prices-2001-2026/blob/main/data/mandi_daily_by_year/mandi_daily_2025.parquet) and [2026](https://huggingface.co/datasets/DHIVAKARNAIDUSUNKARI/mandi-india-daily-prices-2001-2026/blob/main/data/mandi_daily_by_year/mandi_daily_2026.parquet) Parquet partitions with `refresh_market.py --parquet PATH --since 2025-10-23` to reproduce the data window. Ingestion accepted 44,183 observations across 33 reported districts, 598 reported market names and 124 commodities. District and market spellings follow the archive.

| Evaluation | MAE | RMSE | R² |
| --- | ---: | ---: | ---: |
| Saved yield model, original random holdout (3,866 rows) | 0.99 t/ha | 2.59 t/ha | 0.945 |
| Refit yield forest, 2016–2020 holdout (4,198 rows) | 1.20 t/ha | 3.30 t/ha | 0.909 |
| Historical crop median, same chronological holdout | 1.96 t/ha | 5.86 t/ha | 0.712 |

The saved crop recommendation forest had **99.55% accuracy** and **99.55% macro F1** on its original 440-row holdout. The majority-class baseline had **4.55% accuracy**. These figures evaluate the tabular models on their supplied datasets. The location-based components of the app include additional rules and estimated inputs.

The saved leaf classifier had **93.86% accuracy** and **93.77% macro F1** on 456 PlantVillage color images, with 12 examples per class from the reconstructed validation split. On 444 matched pairs, accuracy was **93.69%** on color images and **64.86%** on the segmented variants. The predicted class changed on **35.14%** of pairs. For 19 Grad-CAM overlays measured against the near-black segmentation masks, the median share of positive heat outside the leaf proxy was **25.43%**. Segmentation also changes appearance at leaf boundaries, so the paired results show sensitivity to image presentation. Checkpoint selection used the validation set. The results do not estimate field accuracy.

| Market series | Selected method | Held-out MAE | Held-out RMSE |
| --- | --- | ---: | ---: |
| Cucumber, Pune (Manjri) | Last price | ₹246.43 | ₹330.04 |
| Bottle gourd, Panvel | Recent median | ₹704.17 | ₹865.72 |
| Rice, Alibagh | Last price | ₹0.00 | ₹0.00 |
| Bitter gourd, Nasik | Recent median | ₹951.23 | ₹1,008.16 |

Market errors are in rupees per quintal. These are retrospective comparisons on sparsely reported series. Each series calibrated at most one of the seven horizons, so none qualified for publication. The rice test pairs repeated recorded prices, and the zero error describes those pairs only.

[Machine-readable results and figures](evaluation/) include per-class precision and recall, confusion matrices and observed-versus-predicted plots.

![Reported tomato prices and stale data notice in the Market tab](evaluation/market-chart-demo.png)

| Example leaf input | Grad-CAM from the running disease endpoint |
| --- | --- |
| ![Original leaf photograph](SmartFarm_Project/ai/test_leaf.JPG) | ![Grad-CAM overlay](evaluation/leaf-gradcam.png) |

Use `python evaluate_disease.py PATH_TO_INDEPENDENT_TEST_FOLDER` when classified independent field photos are available. The repository image archive is external to the consolidated ZIP. Copy it into `Project_Datasets` to reproduce the PlantVillage validation sample.

- [x] Imported and audited archived mandi prices. Tested crop filtering, market comparison, stale-data handling and forecast logic.
- [x] Launched both servers with the Windows script and an existing Python environment. Exercised the Expo screens, geolocation-to-weather crop flow, and FastAPI recommendation and yield endpoints.
- [x] Tested assistant language routing and quota handling with provider mocks. The browser displayed the missing-key message from the real API.
- [x] Ran the saved model through the TensorFlow disease endpoint, decoded its Grad-CAM image and verified invalid file handling.
- [x] Generated MP3 audio through the existing speech provider in English, Hindi and Marathi.
- [ ] Live government refresh and Gemini generation require configured keys. Supabase writes and policy verification require a reachable project and test accounts.
- [ ] Native Android, live microphone dictation and externally collected disease images still need verification.

## Deployment and limitations

The script binds the API to localhost for development. A public deployment needs authenticated and rate-limited LLM, speech and image endpoints, a configured browser origin list, and a separate market refresh job. Test row-level Supabase policies with two accounts before deployment. Restrict profiles to their owner or the necessary role, booking reads to participants, status changes to the listing owner, and interest records to the relevant applicant and employer. Browser-side filters alone provide no access control.

Historical data can demonstrate the Market UI during an upstream outage. Use the latest report date to decide whether a quote is current. Actual sale prices can differ from the ranges estimated using historical errors. The disease dataset uses controlled images, so field accuracy and the reliability of background-sensitive explanations need independent validation. The planning estimates require local soil, seasonal rainfall and crop expertise for farm-level use.

Future improvements include a field-photo validation set, broader daily market coverage and regional supply analysis using verified production, demand and arrivals.
