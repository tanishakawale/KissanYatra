# Kissan Yatra upgrade patch
Copy the folders in this ZIP over the corresponding folders in your original project (back up first). This is a patch, not a standalone project. Existing dependencies and models remain on your computer.

## Run
From SmartFarm_Project/ai in PowerShell, activate your existing Python environment, set `$env:OPENAI_API_KEY = "your-key"` privately, and run `python -m uvicorn api.main:app --host 0.0.0.0 --port 8000`. The assistant uses a server-side OpenAI API key (API billing separate). Never put it in the mobile app. From mobile, set `$env:EXPO_PUBLIC_AI_API_URL = "http://127.0.0.1:8000"` for local browser, or your computer LAN IP for a physical phone, then `npx expo start --web`. Existing dependencies suffice for browser voice; microphone support depends on browser and secure context. Native voice is not implemented.

## Features and limitations
- AI tab: English/Hindi/Marathi text generation, lexical retrieval from existing crop profiles and disease metadata; limited crop-name translation, not a full multilingual embedding index. Retrieved record IDs are displayed. External model answers are not verified agricultural advice.
- Browser speech recognition and synthesis; native app supports text only.
- Grad-CAM uses the nested MobileNetV2 final spatial features and original classification head. Requires original Keras model. Existing training code contains internal rescaling, so inference now uses raw 0–255 pixels. Missing model returns HTTP 503 rather than fabricated confidence. Grad-CAM may be unavailable for a different saved architecture.
- Forecast uses user-supplied dated historical prices (one crop/market/unit), linear trend and chronological holdout MAE versus last-value baseline. No live price feed or supplied historical data.
- Evaluation: from AI folder run `python evaluate_disease.py PATH_TO_INDEPENDENT_TEST_FOLDER` with matplotlib and scikit-learn installed. Folder names must match class_names.json. Generates metrics and confusion matrix; no fabricated results. Use independent test data, not training images.
- Existing crop recommendation fallback behavior is unchanged; its displayed scores have not been independently validated.
- Architecture: Expo UI -> FastAPI -> local model/knowledge records or server-side LLM; existing Supabase authentication and marketplace remain unchanged. New API routes are not authenticated; use locally only until access controls and rate limiting are added.
