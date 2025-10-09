#!/usr/bin/env python3
"""
Model Weights Downloader
This script helps collaborators download the pre-trained model weights.

Usage:
    python download_model_weights.py
"""

import os
import requests
import sys
from pathlib import Path

def download_file(url: str, local_path: str, description: str = "file"):
    """Download a file with progress indicator."""
    try:
        print(f"Downloading {description}...")
        response = requests.get(url, stream=True)
        response.raise_for_status()
        
        # Create directory if it doesn't exist
        os.makedirs(os.path.dirname(local_path), exist_ok=True)
        
        total_size = int(response.headers.get('content-length', 0))
        downloaded_size = 0
        
        with open(local_path, 'wb') as file:
            for chunk in response.iter_content(chunk_size=8192):
                if chunk:
                    file.write(chunk)
                    downloaded_size += len(chunk)
                    if total_size > 0:
                        progress = (downloaded_size / total_size) * 100
                        print(f"\rProgress: {progress:.1f}%", end="", flush=True)
        
        print(f"\n✅ {description} downloaded successfully!")
        return True
        
    except Exception as e:
        print(f"\n❌ Error downloading {description}: {e}")
        return False

def main():
    """Main function to download model weights."""
    
    # Define paths
    weights_dir = Path("backend/ml/weights")
    model_pth_path = weights_dir / "skin_resnet18_fast.pth"
    model_json_path = weights_dir / "skin_resnet18_fast.json"
    
    print("🚀 AI Doctor - Model Weights Downloader")
    print("=" * 50)
    
    # Check if files already exist
    if model_pth_path.exists() and model_json_path.exists():
        print("✅ Model weights already exist!")
        response = input("Do you want to re-download them? (y/n): ").lower()
        if response != 'y':
            print("Skipping download.")
            return
    
    # NOTE: Replace these URLs with actual download links
    # You'll need to host these files somewhere accessible (Google Drive, Dropbox, etc.)
    model_urls = {
        "pth": "https://your-hosting-service.com/skin_resnet18_fast.pth",
        "json": "https://your-hosting-service.com/skin_resnet18_fast.json"
    }
    
    print("\n🔗 Download URLs needed!")
    print("=" * 30)
    print("To use this script, the project owner needs to:")
    print("1. Upload model files to a cloud service (Google Drive, Dropbox, etc.)")
    print("2. Get public download links")
    print("3. Update the URLs in this script")
    print("\nRequired files:")
    print(f"- {model_pth_path}")
    print(f"- {model_json_path}")
    
    # For now, show manual instructions
    print("\n📋 Manual Setup Instructions:")
    print("=" * 35)
    print("1. Contact the project owner for model weights")
    print("2. Place the following files in backend/ml/weights/:")
    print("   - skin_resnet18_fast.pth (PyTorch model weights)")
    print("   - skin_resnet18_fast.json (Model configuration)")
    print("3. Ensure the files are exactly named as shown above")
    
    # If URLs are provided, attempt download
    if all(url != "https://your-hosting-service.com/skin_resnet18_fast.pth" for url in model_urls.values()):
        print("\n🔄 Attempting to download...")
        
        success_count = 0
        if download_file(model_urls["pth"], str(model_pth_path), "Model weights (.pth)"):
            success_count += 1
        if download_file(model_urls["json"], str(model_json_path), "Model config (.json)"):
            success_count += 1
        
        if success_count == 2:
            print("\n🎉 All model files downloaded successfully!")
            print("You can now run the application.")
        else:
            print(f"\n⚠️  Only {success_count}/2 files downloaded successfully.")
            print("Please check the URLs and try again.")
    
    print("\n📝 Next Steps:")
    print("1. Ensure you have completed the setup guide (SETUP_FOR_COLLABORATORS.md)")
    print("2. Set up your .env file with API keys")
    print("3. Run the application: uvicorn backend.main:app --reload")

if __name__ == "__main__":
    main()