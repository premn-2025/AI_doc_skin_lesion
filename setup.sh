#!/bin/bash

# Quick Setup Script for AI Doctor - Skin Lesion Analysis Platform
# This script helps collaborators set up the development environment

echo "================================"
echo "AI Doctor - Quick Setup Script"
echo "================================"
echo

# Check if Python is installed
if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 is not installed"
    echo "Please install Python 3.9+ from https://python.org"
    exit 1
fi

echo "✅ Python found"
python3 --version

# Check if we're in the right directory
if [ ! -f "requirements.txt" ]; then
    echo "❌ requirements.txt not found"
    echo "Please run this script from the AI_doc_skin_lesion directory"
    exit 1
fi

echo "✅ Found requirements.txt"

# Create virtual environment
echo
echo "🔧 Creating virtual environment..."
if [ ! -d "ai_doctor_env" ]; then
    python3 -m venv ai_doctor_env
    if [ $? -ne 0 ]; then
        echo "❌ Failed to create virtual environment"
        exit 1
    fi
    echo "✅ Virtual environment created"
else
    echo "✅ Virtual environment already exists"
fi

# Activate virtual environment and install dependencies
echo
echo "📦 Installing dependencies..."
source ai_doctor_env/bin/activate
if [ $? -ne 0 ]; then
    echo "❌ Failed to activate virtual environment"
    exit 1
fi

pip install -r requirements.txt
if [ $? -ne 0 ]; then
    echo "❌ Failed to install dependencies"
    exit 1
fi

echo "✅ Dependencies installed successfully"

# Check for .env file
echo
if [ ! -f ".env" ]; then
    echo "⚠️  .env file not found"
    if [ -f ".env.template" ]; then
        echo "📋 Copying .env.template to .env..."
        cp .env.template .env
        echo "✅ .env file created from template"
        echo
        echo "🔧 IMPORTANT: Edit .env file and add your API keys!"
        echo "   - Get Gemini API key from: https://makersuite.google.com/app/apikey"
        echo "   - Update MySQL password and database settings"
        echo "   - Generate a strong JWT secret key"
    else
        echo "❌ No .env.template found either"
        echo "Please create a .env file manually"
    fi
else
    echo "✅ .env file exists"
fi

# Check for model weights
echo
echo "🤖 Checking AI model weights..."
if [ -f "backend/ml/weights/skin_resnet18_fast.pth" ]; then
    echo "✅ Model weights found"
else
    echo "⚠️  Model weights not found"
    echo
    echo "📋 To get model weights:"
    echo "   1. Contact the project owner"
    echo "   2. Or run: python download_model_weights.py"
    echo "   3. Or train your own: python scripts/train_skin.py"
fi

# Check MySQL
echo
echo "🗄️  Checking MySQL..."
if command -v mysql &> /dev/null; then
    echo "✅ MySQL found"
    mysql --version
else
    echo "⚠️  MySQL not found"
    echo "Please install MySQL Server"
fi

# Check Node.js for frontend
echo
echo "🌐 Checking Node.js for frontend..."
if command -v node &> /dev/null; then
    echo "✅ Node.js found"
    node --version
else
    echo "⚠️  Node.js not found"
    echo "Please install Node.js 18+ from https://nodejs.org"
fi

# Final instructions
echo
echo "================================"
echo "🎉 Setup Complete!"
echo "================================"
echo
echo "📋 Next Steps:"
echo "  1. Edit .env file with your credentials"
echo "  2. Set up MySQL database:"
echo "     mysql -u root -p"
echo "     CREATE DATABASE skin_lesion_ai_db;"
echo "  3. Get model weights (see instructions above)"
echo "  4. Start backend: cd backend && uvicorn main:app --reload"
echo "  5. Start frontend: cd frontend-react && npm install && npm run dev"
echo
echo "📖 For detailed instructions, see: SETUP_FOR_COLLABORATORS.md"
echo
echo "🧪 To validate your setup, run: ./validate_setup.sh"
echo

# Make scripts executable
chmod +x setup.sh
chmod +x validate_setup.sh