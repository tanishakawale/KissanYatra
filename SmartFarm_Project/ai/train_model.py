import os
import json
import tensorflow as tf
from tensorflow.keras import layers, models
from tensorflow.keras.applications import MobileNetV2

# ============================================================
# SMART FARM - CROP DISEASE DETECTION
# CNN TRAINING SCRIPT
# ============================================================

# ------------------------------------------------------------
# CONFIGURATION
# ------------------------------------------------------------

DATASET_DIR = r"C:\temu\Project_Datasets\disease_images\plantvillage dataset\color"

MODEL_DIR = r"C:\temu\SmartFarm_AI\model"
MODEL_PATH = os.path.join(MODEL_DIR, "disease_model.keras")
CLASS_NAMES_PATH = os.path.join(MODEL_DIR, "class_names.json")

IMAGE_SIZE = (224, 224)
BATCH_SIZE = 32
EPOCHS = 10
SEED = 123

# ------------------------------------------------------------
# CREATE MODEL DIRECTORY
# ------------------------------------------------------------

os.makedirs(MODEL_DIR, exist_ok=True)

print("=" * 70)
print("SMART FARM - CROP DISEASE DETECTION CNN")
print("=" * 70)

# ------------------------------------------------------------
# CHECK DATASET
# ------------------------------------------------------------

if not os.path.exists(DATASET_DIR):
    raise FileNotFoundError(
        f"\nDataset not found:\n{DATASET_DIR}"
    )

print("\nDataset:")
print(DATASET_DIR)

# ------------------------------------------------------------
# LOAD TRAINING DATA
# ------------------------------------------------------------

print("\nLoading training dataset...")

train_dataset = tf.keras.utils.image_dataset_from_directory(
    DATASET_DIR,
    validation_split=0.20,
    subset="training",
    seed=SEED,
    image_size=IMAGE_SIZE,
    batch_size=BATCH_SIZE,
)

# ------------------------------------------------------------
# LOAD VALIDATION DATA
# ------------------------------------------------------------

print("\nLoading validation dataset...")

validation_dataset = tf.keras.utils.image_dataset_from_directory(
    DATASET_DIR,
    validation_split=0.20,
    subset="validation",
    seed=SEED,
    image_size=IMAGE_SIZE,
    batch_size=BATCH_SIZE,
)

# ------------------------------------------------------------
# CLASS NAMES
# ------------------------------------------------------------

class_names = train_dataset.class_names
num_classes = len(class_names)

print("\n" + "=" * 70)
print(f"Number of classes: {num_classes}")
print("=" * 70)

for i, class_name in enumerate(class_names):
    print(f"{i:2d}: {class_name}")

if num_classes != 38:
    raise ValueError(
        f"Expected 38 classes, but found {num_classes}."
    )

# ------------------------------------------------------------
# SAVE CLASS NAMES
# ------------------------------------------------------------

with open(CLASS_NAMES_PATH, "w", encoding="utf-8") as file:
    json.dump(class_names, file, indent=4, ensure_ascii=False)

print(f"\nClass names saved to:")
print(CLASS_NAMES_PATH)

# ------------------------------------------------------------
# PERFORMANCE OPTIMIZATION
# ------------------------------------------------------------

AUTOTUNE = tf.data.AUTOTUNE

train_dataset = train_dataset.prefetch(buffer_size=AUTOTUNE)
validation_dataset = validation_dataset.prefetch(buffer_size=AUTOTUNE)

# ------------------------------------------------------------
# DATA AUGMENTATION
# ------------------------------------------------------------

data_augmentation = tf.keras.Sequential(
    [
        layers.RandomFlip("horizontal"),
        layers.RandomRotation(0.10),
        layers.RandomZoom(0.10),
        layers.RandomContrast(0.10),
    ],
    name="data_augmentation",
)

# ------------------------------------------------------------
# MOBILE NET V2 BASE MODEL
# ------------------------------------------------------------

print("\nLoading MobileNetV2 CNN...")

base_model = MobileNetV2(
    input_shape=(224, 224, 3),
    include_top=False,
    weights="imagenet",
)

# Freeze the pretrained CNN initially
base_model.trainable = False

# ------------------------------------------------------------
# BUILD CLASSIFIER
# ------------------------------------------------------------

inputs = layers.Input(shape=(224, 224, 3))

x = data_augmentation(inputs)

# MobileNetV2 expects pixels in [-1, 1]
x = layers.Rescaling(
    1.0 / 127.5,
    offset=-1
)(x)

x = base_model(x, training=False)

x = layers.GlobalAveragePooling2D()(x)

x = layers.Dropout(0.30)(x)

outputs = layers.Dense(
    num_classes,
    activation="softmax"
)(x)

model = models.Model(
    inputs,
    outputs,
    name="SmartFarm_Disease_CNN"
)

# ------------------------------------------------------------
# COMPILE MODEL
# ------------------------------------------------------------

model.compile(
    optimizer=tf.keras.optimizers.Adam(
        learning_rate=0.001
    ),
    loss="sparse_categorical_crossentropy",
    metrics=["accuracy"],
)

# ------------------------------------------------------------
# SHOW MODEL
# ------------------------------------------------------------

print("\n" + "=" * 70)
print("MODEL SUMMARY")
print("=" * 70)

model.summary()

# ------------------------------------------------------------
# CALLBACKS
# ------------------------------------------------------------

callbacks = [
    tf.keras.callbacks.ModelCheckpoint(
        MODEL_PATH,
        monitor="val_accuracy",
        save_best_only=True,
        verbose=1,
    ),

    tf.keras.callbacks.EarlyStopping(
        monitor="val_accuracy",
        patience=3,
        restore_best_weights=True,
        verbose=1,
    ),

    tf.keras.callbacks.ReduceLROnPlateau(
        monitor="val_loss",
        factor=0.5,
        patience=2,
        min_lr=1e-6,
        verbose=1,
    ),
]

# ------------------------------------------------------------
# TRAIN
# ------------------------------------------------------------

print("\n" + "=" * 70)
print("STARTING CNN TRAINING")
print("=" * 70)

history = model.fit(
    train_dataset,
    validation_data=validation_dataset,
    epochs=EPOCHS,
    callbacks=callbacks,
)

# ------------------------------------------------------------
# SAVE FINAL MODEL
# ------------------------------------------------------------

model.save(MODEL_PATH)

print("\n" + "=" * 70)
print("TRAINING COMPLETE")
print("=" * 70)

print(f"\nModel saved to:")
print(MODEL_PATH)

print(f"\nClass names saved to:")
print(CLASS_NAMES_PATH)

# ------------------------------------------------------------
# FINAL EVALUATION
# ------------------------------------------------------------

print("\nEvaluating model on validation dataset...")

loss, accuracy = model.evaluate(
    validation_dataset,
    verbose=1,
)

print("\n" + "=" * 70)
print("FINAL RESULTS")
print("=" * 70)

print(f"Validation Loss:     {loss:.4f}")
print(f"Validation Accuracy: {accuracy * 100:.2f}%")

print("\nDisease detection CNN is ready. ✅")