from ..inference import MelanomaInference

# Create an alias for backward compatibility
predict_lesion = None

try:
    # Initialize the inference model
    inference_model = MelanomaInference()
    
    def predict_lesion(image_path: str):
        """Predict lesion malignancy from image path."""
        return inference_model.predict(image_path)
        
except Exception as e:
    print(f"Warning: Could not initialize ML model: {e}")
    
    def predict_lesion(image_path: str):
        """Fallback prediction function."""
        return {
            "prediction": "benign", 
            "confidence": 0.5, 
            "risk_score": 0.5,
            "error": "ML model not available"
        }