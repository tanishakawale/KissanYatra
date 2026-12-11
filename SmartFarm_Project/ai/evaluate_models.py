"""Evaluate the bundled models without writing to the model directory."""
import argparse
import json
from bisect import bisect_left
from pathlib import Path

import joblib
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.dummy import DummyClassifier
from sklearn.metrics import (
    ConfusionMatrixDisplay, classification_report, mean_absolute_error,
    root_mean_squared_error, r2_score,
)
from sklearn.model_selection import train_test_split

AI = Path(__file__).resolve().parent
DATA = AI.parents[1] / "Project_Datasets"
MODEL = AI / "model"


def confusion(title, target, prediction, labels, output):
    fig, ax = plt.subplots(figsize=(9, 8))
    ConfusionMatrixDisplay.from_predictions(target, prediction, labels=labels,
                                            normalize="true", cmap="Greens", include_values=False, ax=ax)
    ax.set_title(title, loc="left", fontweight="bold")
    ax.tick_params(axis="both", labelsize=6)
    ax.tick_params(axis="x", labelrotation=90)
    fig.savefig(output, dpi=250, bbox_inches="tight")
    plt.close(fig)


def recommendation(out):
    data = pd.read_csv(DATA / "crop_recommendation_v1.csv.csv")
    features = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]
    x, y = data[features], data["label"]
    train_x, test_x, train_y, test_y = train_test_split(x, y, test_size=0.2, random_state=42, stratify=y)
    model = joblib.load(MODEL / "crop_recommender_model.joblib")
    fitted = model.predict(test_x)
    baseline = DummyClassifier(strategy="most_frequent").fit(train_x, train_y).predict(test_x)
    confusion("Crop recommendation · original holdout", test_y, fitted, model.classes_, out / "recommendation.png")
    return {
        "scope": "Reconstructed original seeded holdout, not external farm validation",
        "test_rows": len(test_y),
        "saved_random_forest": classification_report(test_y, fitted, output_dict=True, zero_division=0),
        "majority_baseline": classification_report(test_y, baseline, output_dict=True, zero_division=0),
    }


def regression(y, pred):
    return dict(mae=float(mean_absolute_error(y, pred)), rmse=float(root_mean_squared_error(y, pred)),
                r2=float(r2_score(y, pred)))


def crop_yield(out):
    data = pd.read_csv(DATA / "crop_yield.csv")
    for name in ("Crop", "State", "Season"):
        data[name] = data[name].str.strip()
    data = data.dropna(subset=["Crop", "Season", "State", "Area", "Annual_Rainfall", "Yield"])
    limits = np.where(data.Crop.str.lower().str.contains("sugarcane"), 150, 40)
    data = data[(data.Area > 0) & (data.Yield > 0) & (data.Annual_Rainfall > 0) & (data.Yield <= limits)]
    model = joblib.load(MODEL / "crop_yield_model.joblib")
    features = list(model.feature_names_in_)
    _, random_test = train_test_split(data, test_size=0.2, random_state=42)
    random_prediction = model.predict(random_test[features])
    years = sorted(data.Crop_Year.unique())
    cutoff = years[-5]
    train, test = data[data.Crop_Year < cutoff], data[data.Crop_Year >= cutoff]
    challenger = clone(model).set_params(regressor__n_jobs=2)
    challenger.fit(train[features], train.Yield)
    predictions = challenger.predict(test[features])
    baseline = test.Crop.map(train.groupby("Crop").Yield.median()).fillna(train.Yield.median())
    fig, axes = plt.subplots(1, 2, figsize=(10, 4.7), sharex=True, sharey=True, layout="constrained")
    for ax, pred, label in zip(axes, (predictions, baseline), ("Random forest refit", "Crop-median baseline")):
        ax.scatter(test.Yield, pred, s=10, alpha=0.3, c="#237552", edgecolors="none", rasterized=True)
        ax.plot([0, 150], [0, 150], linestyle="--", linewidth=1, color="#777")
        ax.set(xlabel="Observed yield (t/ha)", title=label, xlim=(0, 150), ylim=(0, 150))
    axes[0].set_ylabel("Predicted yield (t/ha)")
    fig.suptitle(f"Yield on later years · {cutoff}–{years[-1]}", fontweight="bold")
    fig.savefig(out / "yield.png", dpi=250)
    plt.close(fig)
    return dict(
        scope="Saved model on original random holdout. Refit uses only earlier years for chronological comparison.",
        random_holdout_rows=len(random_test),
        saved_random_forest=regression(random_test.Yield, random_prediction),
        chronological_test_years=[int(cutoff), int(years[-1])],
        chronological_test_rows=len(test),
        refit_random_forest=regression(test.Yield, predictions),
        historical_crop_median=regression(test.Yield, baseline),
    )


def disease(out):
    import keras
    from PIL import Image
    from api.disease_explain import activation_map

    root = DATA / "disease_images" / "plantvillage dataset"
    names = json.loads((MODEL / "class_names.json").read_text(encoding="utf-8"))
    paths = [(path, i) for i, name in enumerate(names) for path in sorted((root / "color" / name).iterdir())
             if path.suffix.lower() in {".jpg", ".jpeg", ".png", ".bmp", ".gif"}]
    order = np.random.RandomState(123).permutation(len(paths))
    partition = [paths[i] for i in order[-int(len(paths) * .2):]]
    by_class = [[] for _ in names]
    for path, index in partition:
        if len(by_class[index]) < 12:
            by_class[index].append((path, index))
    sample = [item for group in by_class for item in group]
    model = keras.models.load_model(MODEL / "disease_model.keras", compile=False)
    assert model.output_shape[-1] == len(names)

    def infer(samples):
        probs = []
        for start in range(0, len(samples), 16):
            images = []
            for path, _ in samples[start:start + 16]:
                with Image.open(path) as image:
                    images.append(np.asarray(image.convert("RGB").resize((224, 224), Image.Resampling.BILINEAR)))
            probs.extend(keras.ops.convert_to_numpy(model(np.asarray(images, dtype=np.float32), training=False)))
        return np.array(probs)

    y = np.asarray([label for _, label in sample])
    scores = infer(sample)
    predicted = scores.argmax(axis=1)
    ids = list(range(len(names)))
    report = classification_report(y, predicted, labels=ids, target_names=names, output_dict=True, zero_division=0)
    confusion("Disease classifier · PlantVillage validation sample",
              [names[i] for i in y], [names[i] for i in predicted], names, out / "disease.png")
    masks = []
    for name in names:
        directory = root / "segmented" / name
        paths = sorted((path for path in directory.iterdir() if path.stem.casefold().endswith("masked")),
                       key=lambda path: path.name.casefold()) if directory.is_dir() else []
        masks.append(([path.name.casefold() for path in paths], paths))
    pairs = []
    for i, (color_path, label) in enumerate(sample):
        mask_names, paths = masks[label]
        prefix = color_path.stem.casefold()
        candidates = paths[bisect_left(mask_names, prefix):bisect_left(mask_names, prefix + chr(0x10FFFF))]
        if len(candidates) == 1:
            pairs.append((i, candidates[0], label))
    comparison = {}
    if pairs:
        predictions = infer([(path, label) for _, path, label in pairs]).argmax(axis=1)
        indices = [index for index, _, _ in pairs]
        comparison = dict(pairs=len(pairs), original_accuracy=float(np.mean(predicted[indices] == y[indices])),
                          segmented_accuracy=float(np.mean(predictions == y[indices])),
                          disagreement=float(np.mean(predictions != predicted[indices])))
        outside = []
        stride = max(1, len(pairs) // 20)
        for index, segmented, _ in pairs[::stride][:20]:
            with Image.open(sample[index][0]) as img, Image.open(segmented) as mask:
                if img.size != mask.size:
                    continue
                rgb = np.asarray(img.convert("RGB").resize((224, 224), Image.Resampling.BILINEAR))
                leaf = np.max(np.asarray(mask.convert("RGB").resize((224, 224))), axis=-1) > 12
                if not 0.03 < leaf.mean() < 0.97:
                    continue
                cam = activation_map(model, rgb[None, ...].astype(np.float32), int(predicted[index]))
                if cam is None:
                    continue
                resized = np.asarray(Image.fromarray(cam).resize((224, 224), Image.Resampling.BILINEAR))
                outside.append(float(resized[~leaf].sum() / resized.sum()))
        if outside:
            comparison["background_heat_proxy"] = dict(
                images=len(outside), median=float(np.median(outside)), maximum=float(max(outside)),
                description="Share of positive Grad-CAM intensity outside near-black segmentation masks")
    return dict(scope="Stratified sample of reconstructed seeded validation. Checkpoint selection used validation; "
                      "no independent field test has been established.",
                validation_pool=len(partition), samples=len(sample), metrics=report, paired_background_check=comparison)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=AI.parents[1] / "evaluation")
    parser.add_argument("--only", choices=("recommendation", "yield", "disease"))
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    checks = {"recommendation": recommendation, "yield": crop_yield, "disease": disease}
    for name, run in checks.items():
        if args.only is None or args.only == name:
            result = run(args.output)
            (args.output / f"{name}.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
            print(f"{name}: {args.output / (name + '.json')}", flush=True)


if __name__ == "__main__":
    main()
