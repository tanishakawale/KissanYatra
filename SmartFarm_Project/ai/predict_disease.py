"""Run the saved leaf model on a local photograph."""
import argparse
import json
from pathlib import Path

import keras
import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("image", type=Path, nargs="?", default=ROOT / "test_leaf.JPG")
    args = parser.parse_args()

    model = keras.models.load_model(ROOT / "model/disease_model.keras", compile=False)
    labels = json.loads((ROOT / "model/class_names.json").read_text(encoding="utf-8"))
    with Image.open(args.image) as original:
        image = ImageOps.exif_transpose(original).convert("RGB").resize((224, 224), Image.Resampling.BILINEAR)
    prediction = keras.ops.convert_to_numpy(model(np.asarray(image, dtype=np.float32)[None], training=False))[0]
    if len(labels) != len(prediction):
        raise ValueError("Disease class mapping does not match prediction output")
    index = int(np.argmax(prediction))
    print(json.dumps({"label": labels[index], "model_score": round(float(prediction[index]), 4)}, indent=2))


if __name__ == "__main__":
    main()
