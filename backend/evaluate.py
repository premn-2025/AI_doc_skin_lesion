"""Utility helpers for manual model spot-checks.

The script intentionally reuses the production inference pipeline so that
preprocessing, weight discovery, and label semantics stay consistent between
experiments and the live API.
"""

from pathlib import Path

from backend.inference import MelanomaInference


_INFER = MelanomaInference()


def predict_image(image_path: str) -> str:
    """Return the predicted label for ``image_path``."""
    result = _INFER.predict_path(image_path)
    return str(result.get("label", "unknown")).capitalize()


if __name__ == "__main__":
    sample = Path("dataset/melanoma_cancer_dataset/test/malignant/melanoma_10109.jpg")
    if not sample.exists():
        raise SystemExit(f"Sample image not found: {sample}")
    prediction = predict_image(str(sample))
    print(f"Prediction: {prediction}")
