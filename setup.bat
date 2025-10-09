@echo off
REM Quick Setup Script for AI Doctor - Skin Lesion Analysis Platform
REM This script helps collaborators set up the development environment

echo ================================
echo AI Doctor - Quick Setup Script
echo ================================
echo.

REM Check if Python is installed
python --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Python is not installed or not in PATH
    echo Please install Python 3.9+ from https://python.org
    pause
    exit /b 1
)

echo ✅ Python found
python --version

REM Check if we're in the right directory
if not exist "requirements.txt" (
    echo ❌ requirements.txt not found
    echo Please run this script from the AI_doc_skin_lesion directory
    pause
    exit /b 1
)

echo ✅ Found requirements.txt

REM Create virtual environment
echo.
echo 🔧 Creating virtual environment...
if not exist "ai_doctor_env" (
    python -m venv ai_doctor_env
    if errorlevel 1 (
        echo ❌ Failed to create virtual environment
        pause
        exit /b 1
    )
    echo ✅ Virtual environment created
) else (
    echo ✅ Virtual environment already exists
)

REM Activate virtual environment and install dependencies
echo.
echo 📦 Installing dependencies...
call ai_doctor_env\Scripts\activate.bat
if errorlevel 1 (
    echo ❌ Failed to activate virtual environment
    pause
    exit /b 1
)

pip install -r requirements.txt
if errorlevel 1 (
    echo ❌ Failed to install dependencies
    pause
    exit /b 1
)

echo ✅ Dependencies installed successfully

REM Check for .env file
echo.
if not exist ".env" (
    echo ⚠️  .env file not found
    if exist ".env.template" (
        echo 📋 Copying .env.template to .env...
        copy .env.template .env
        echo ✅ .env file created from template
        echo.
        echo 🔧 IMPORTANT: Edit .env file and add your API keys!
        echo    - Get Gemini API key from: https://makersuite.google.com/app/apikey
        echo    - Update MySQL password and database settings
        echo    - Generate a strong JWT secret key
    ) else (
        echo ❌ No .env.template found either
        echo Please create a .env file manually
    )
) else (
    echo ✅ .env file exists
)

REM Check for model weights
echo.
echo 🤖 Checking AI model weights...
if exist "backend\ml\weights\skin_resnet18_fast.pth" (
    echo ✅ Model weights found
) else (
    echo ⚠️  Model weights not found
    echo.
    echo 📋 To get model weights:
    echo    1. Contact the project owner
    echo    2. Or run: python download_model_weights.py
    echo    3. Or train your own: python scripts\train_skin.py
)

REM Check MySQL
echo.
echo 🗄️  Checking MySQL...
mysql --version >nul 2>&1
if errorlevel 1 (
    echo ⚠️  MySQL not found in PATH
    echo Please install MySQL Server and add it to PATH
) else (
    echo ✅ MySQL found
    mysql --version
)

REM Final instructions
echo.
echo ================================
echo 🎉 Setup Complete!
echo ================================
echo.
echo 📋 Next Steps:
echo   1. Edit .env file with your credentials
echo   2. Set up MySQL database:
echo      mysql -u root -p
echo      CREATE DATABASE skin_lesion_ai_db;
echo   3. Get model weights (see instructions above)
echo   4. Start backend: cd backend ^&^& uvicorn main:app --reload
echo   5. Start frontend: cd frontend-react ^&^& npm install ^&^& npm run dev
echo.
echo 📖 For detailed instructions, see: SETUP_FOR_COLLABORATORS.md
echo.

pause