"""Grad-CAM for the trained MobileNetV2 classifier in train_model.py."""
import base64
import io
import numpy as np
from PIL import Image


def activation_map(model, pixels, index):
    import keras
    layers = model.layers
    candidates = [(i, layer) for i, layer in enumerate(layers)
                  if isinstance(layer, keras.Model)
                  and len(layer.output.shape) == 4
                  and 'mobilenet' in layer.name.lower()]
    if len(candidates) != 1:
        raise ValueError('Expected one MobileNetV2 spatial backbone')
    i, backbone = candidates[0]
    x = pixels
    for layer in layers[:i]:
        if not isinstance(layer, keras.layers.InputLayer):
            x = layer(x, training=False)
    head = layers[i + 1:]
    if (len(head) != 3 or not isinstance(head[0], keras.layers.GlobalAveragePooling2D)
            or head[0].data_format != "channels_last" or head[0].keepdims
            or not isinstance(head[1], keras.layers.Dropout)
            or not isinstance(head[2], keras.layers.Dense)):
        raise ValueError("Expected global average pooling, inactive dropout, and a dense head")
    features = keras.ops.convert_to_numpy(backbone(x, training=False))[0]
    kernel = keras.ops.convert_to_numpy(head[2].kernel)
    # The class logit is a weighted mean of each spatial feature channel.
    # Its gradient is the corresponding trained kernel weight divided by H*W.
    weights = kernel[:, index] / (features.shape[0] * features.shape[1])
    heat = np.maximum(np.einsum("hwc,c->hw", features, weights), 0)
    if not np.isfinite(heat).all() or heat.max() <= 1e-12:
        return None
    return heat / heat.max()


def gradcam(model, pixels, image, index):
    heat = activation_map(model, pixels, index)
    if heat is None:
        return None
    heat = np.asarray(Image.fromarray(np.uint8(heat * 255)).resize((224,224), Image.Resampling.BILINEAR), dtype=np.float32)/255
    original = np.asarray(image.convert('RGB').resize((224,224)), dtype=np.float32)
    # Warm colors indicate positive contribution; transparent low values.
    color = np.stack([np.ones_like(heat)*255, 255*(1-heat), np.zeros_like(heat)], axis=-1)
    alpha = (heat * .65)[...,None]
    overlay = Image.fromarray(np.uint8(np.clip(original*(1-alpha)+color*alpha,0,255)))
    buf = io.BytesIO(); overlay.save(buf,format='PNG')
    return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode('ascii')
