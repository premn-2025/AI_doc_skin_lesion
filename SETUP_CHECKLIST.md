# ✅ Setup Checklist for AI Doctor Project

Use this checklist to ensure your development environment is properly configured.

## 📋 Pre-Setup Requirements

- [ ] Python 3.9+ installed (`python3 --version`)
- [ ] MySQL Server installed and running
- [ ] Node.js 18+ installed (`node --version`)
- [ ] Git installed

## 🔧 Environment Setup

- [ ] Repository cloned locally
- [ ] Virtual environment created (`ai_doctor_env/`)
- [ ] Virtual environment activated
- [ ] Python dependencies installed (`pip install -r requirements.txt`)
- [ ] Frontend dependencies installed (`cd frontend-react && npm install`)

## 🔑 Configuration

- [ ] `.env` file created (from `.env.template`)
- [ ] MySQL credentials updated in `.env`
- [ ] Gemini API key added to `.env` 
  - Get from: https://makersuite.google.com/app/apikey
- [ ] JWT secret key generated and added to `.env`
  - Generate with: `python -c "import secrets; print(secrets.token_urlsafe(32))"`
- [ ] MySQL database created (`CREATE DATABASE skin_lesion_ai_db;`)

## 🤖 AI Model Setup

- [ ] Model weights obtained:
  - [ ] `backend/ml/weights/skin_resnet18_fast.pth`
  - [ ] `backend/ml/weights/skin_resnet18_fast.json`
- [ ] Weights file size verified (should be ~25-100MB for .pth file)

## 🧪 Testing & Validation

- [ ] Backend starts without errors:
  ```bash
  source ai_doctor_env/bin/activate  # Mac/Linux
  # or ai_doctor_env\Scripts\activate  # Windows
  uvicorn backend.main:app --reload
  ```
- [ ] Frontend starts without errors:
  ```bash
  cd frontend-react
  npm run dev
  ```
- [ ] Can access:
  - [ ] Frontend: http://localhost:5173
  - [ ] Backend API docs: http://localhost:8000/docs
- [ ] Database connection works (no connection errors in backend logs)
- [ ] AI model loads successfully (check backend startup logs)
- [ ] LLM integration works (test chat feature)

## 🚨 Common Issues & Solutions

### "ModuleNotFoundError: No module named 'torch'"
```bash
pip install torch torchvision
```

### "Model weights not found"
- Contact project owner for model files
- Or train your own: `python scripts/train_skin.py`

### "mysql.connector.errors.ProgrammingError"
- Check MySQL server is running
- Verify database credentials in `.env`
- Ensure database exists

### "Invalid API key" for Gemini
- Verify your API key is correct
- Check you haven't exceeded API quota
- Ensure no extra spaces in `.env` file

### "Port already in use"
- Kill existing processes on ports 8000 or 5173
- Or use different ports: `uvicorn backend.main:app --port 8001`

## 🎯 Success Indicators

When everything is working correctly, you should see:

1. **Backend startup logs show:**
   - ✅ Database connection successful
   - ✅ Model loaded successfully
   - ✅ Server running on http://localhost:8000

2. **Frontend loads and shows:**
   - ✅ Login/signup pages
   - ✅ No console errors in browser dev tools

3. **Features work:**
   - ✅ User registration/login
   - ✅ Image upload for analysis
   - ✅ AI analysis returns results
   - ✅ Chat/messaging with LLM responses

## 📞 Getting Help

If you're stuck:

1. **Run validation script:** `./validate_setup.sh` (Mac/Linux)
2. **Check error logs** in terminal output
3. **Verify all checklist items** above are completed
4. **Contact project maintainer** with specific error messages

## 🔄 Quick Reset

If you need to start over:

```bash
# Remove virtual environment
rm -rf ai_doctor_env/

# Clean frontend
cd frontend-react && rm -rf node_modules/

# Re-run setup
./setup.sh  # Mac/Linux
# or setup.bat  # Windows
```

---

**💡 Tip:** Keep this checklist handy and work through it step by step. Most issues come from missing environment variables or API keys!