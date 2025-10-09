#!/bin/bash

# Setup Validation Script
# This script tests if the setup was successful

echo "🧪 AI Doctor - Setup Validation"
echo "================================"
echo

# Check if we're in a virtual environment
if [[ "$VIRTUAL_ENV" != "" ]]; then
    echo "✅ Virtual environment active: $VIRTUAL_ENV"
else
    echo "⚠️  No virtual environment detected"
    echo "Please activate your virtual environment first:"
    echo "source ai_doctor_env/bin/activate"
    exit 1
fi

# Check Python packages
echo
echo "🐍 Checking Python packages..."
required_packages=("fastapi" "uvicorn" "torch" "openai" "google-generativeai" "sqlalchemy")

for package in "${required_packages[@]}"; do
    if python -c "import $package" 2>/dev/null; then
        echo "✅ $package installed"
    else
        echo "❌ $package missing"
    fi
done

# Check environment file
echo
echo "🔧 Checking configuration..."
if [ -f ".env" ]; then
    echo "✅ .env file exists"
    
    # Check for critical environment variables
    if grep -q "GEMINI_API_KEY=YOUR_" .env; then
        echo "⚠️  GEMINI_API_KEY needs to be updated in .env"
    elif grep -q "GEMINI_API_KEY=" .env; then
        echo "✅ GEMINI_API_KEY configured"
    else
        echo "❌ GEMINI_API_KEY missing in .env"
    fi
    
    if grep -q "JWT_SECRET_KEY=REPLACE_" .env; then
        echo "⚠️  JWT_SECRET_KEY needs to be updated in .env"
    elif grep -q "JWT_SECRET_KEY=" .env; then
        echo "✅ JWT_SECRET_KEY configured"
    else
        echo "❌ JWT_SECRET_KEY missing in .env"
    fi
else
    echo "❌ .env file missing"
fi

# Check model weights
echo
echo "🤖 Checking AI model..."
if [ -f "backend/ml/weights/skin_resnet18_fast.pth" ]; then
    echo "✅ Model weights found"
    file_size=$(du -h "backend/ml/weights/skin_resnet18_fast.pth" | cut -f1)
    echo "   File size: $file_size"
else
    echo "❌ Model weights missing (backend/ml/weights/skin_resnet18_fast.pth)"
    echo "   Contact project owner or run: python download_model_weights.py"
fi

# Check database connection (if MySQL is available)
echo
echo "🗄️  Testing database connection..."
if command -v mysql &> /dev/null; then
    echo "✅ MySQL client found"
    # Try to extract database info from .env
    if [ -f ".env" ]; then
        db_url=$(grep "DATABASE_URL=" .env | cut -d'=' -f2-)
        if [[ $db_url == *"localhost"* ]]; then
            echo "ℹ️  Database configured for localhost"
            echo "   Make sure MySQL server is running"
        fi
    fi
else
    echo "⚠️  MySQL client not found"
fi

# Check frontend dependencies
echo
echo "🌐 Checking frontend..."
if [ -d "frontend-react/node_modules" ]; then
    echo "✅ Frontend dependencies installed"
else
    echo "⚠️  Frontend dependencies not installed"
    echo "   Run: cd frontend-react && npm install"
fi

# Final summary
echo
echo "================================"
echo "📋 Setup Validation Summary"
echo "================================"

# Count issues
issues=0
if ! python -c "import fastapi" 2>/dev/null; then ((issues++)); fi
if ! python -c "import torch" 2>/dev/null; then ((issues++)); fi
if [ ! -f ".env" ]; then ((issues++)); fi
if [ ! -f "backend/ml/weights/skin_resnet18_fast.pth" ]; then ((issues++)); fi

if [ $issues -eq 0 ]; then
    echo "🎉 Setup appears to be complete!"
    echo
    echo "🚀 To start the application:"
    echo "   Backend:  uvicorn backend.main:app --reload"
    echo "   Frontend: cd frontend-react && npm run dev"
else
    echo "⚠️  Found $issues issue(s) that need attention"
    echo "   Please review the messages above"
fi

echo
echo "📖 For help, see: SETUP_FOR_COLLABORATORS.md"