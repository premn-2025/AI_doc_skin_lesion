# 🚀 Setup Guide for Collaborators

This guide will help you set up the AI Doctor - Skin Lesion Analysis Platform on your local machine.

## 👥 Getting Added as a Collaborator

Before you begin setup, you need to be added as a collaborator to the repository:

1. **Request Access**: Contact the repository owner [@premn-2025](https://github.com/premn-2025) to request collaborator access
2. **Accept Invitation**: Once invited, check your email or visit `https://github.com/premn-2025/AI_doc_skin_lesion/invitations` to accept
3. **Verify Access**: Ensure you can access the repository at: `https://github.com/premn-2025/AI_doc_skin_lesion`

For detailed information about collaborators and contribution guidelines, see [COLLABORATORS.md](./COLLABORATORS.md).

## 📋 Prerequisites

1. **Python 3.9+** installed
2. **MySQL Server** installed and running
3. **Node.js 18+** for the frontend
4. **Git** for version control

## � Quick Start (Recommended)

If you want to get started quickly, use the automated setup scripts:

### For Mac/Linux Users:
```bash
# Make script executable and run
chmod +x setup.sh
./setup.sh

# After setup, validate everything works
./validate_setup.sh
```

### For Windows Users:
```cmd
# Run the setup script
setup.bat

# Then manually validate your setup
```

---

## �🔧 Manual Step-by-Step Setup

If the automated scripts don't work, follow these manual steps:

### 1. Clone and Navigate
```bash
git clone <your-repo-url>
cd AI_doc_skin_lesion
```

### 2. Set Up Python Environment
```bash
# Create virtual environment
python -m venv ai_doctor_env

# Activate it (Windows)
ai_doctor_env\Scripts\activate

# Activate it (Mac/Linux)
source ai_doctor_env/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 3. Create Environment File
Create a `.env` file in the root directory with the following content:

```env
# Database Configuration (Update with your MySQL details)
DATABASE_URL=mysql+pymysql://root:your_password@localhost:3306/skin_lesion_ai_db?charset=utf8mb4
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_DB=skin_lesion_ai_db
MYSQL_USER=root
MYSQL_PASSWORD=your_mysql_password

# JWT Configuration
JWT_SECRET_KEY=your-secret-key-here-make-it-long-and-random
JWT_ALGORITHM=HS256
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=30

# LLM Configuration - You NEED to get these API keys
GEMINI_API_KEY=your-gemini-api-key-here
GEMINI_MODEL=gemini-1.5-flash
LLM_PROVIDER=gemini

# Optional: Ollama Local LLM (if you want to run locally)
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.2:3b
LLM_TIMEOUT_SECONDS=120

# Admin User (will be created automatically)
ADMIN_EMAIL=admin@example.com
ADMIN_USERNAME=admin
ADMIN_PASSWORD=AdminPass123!
```

### 4. Get Required API Keys

#### **For Gemini AI (Primary LLM)**
1. Go to [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Create a new API key
3. Copy the key and paste it in the `.env` file as `GEMINI_API_KEY`

#### **Alternative: OpenAI (Optional)**
1. Go to [OpenAI API](https://platform.openai.com/api-keys)
2. Create an API key
3. Add `OPENAI_API_KEY=your-key-here` to `.env`

### 5. Set Up Database
```bash
# Log into MySQL
mysql -u root -p

# Create the database
CREATE DATABASE skin_lesion_ai_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# Exit MySQL
exit
```

### 6. Get Model Weights
**IMPORTANT**: The AI model weights are missing from the repository. You need to:

**Option A**: Ask the project owner to provide the model files:
- `backend/ml/weights/skin_resnet18_fast.pth`
- `backend/ml/weights/skin_resnet18_fast.json`

**Option B**: Train your own model (takes time):
```bash
cd scripts
python train_skin.py
```

### 7. Run the Application

#### **Backend**
```bash
# Navigate to backend
cd backend

# Run the FastAPI server
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

#### **Frontend**
```bash
# Navigate to frontend
cd frontend-react

# Install dependencies
npm install

# Start development server
npm run dev
```

### 8. Access the Application
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:8000
- **API Documentation**: http://localhost:8000/docs

## 🔍 Troubleshooting

### Common Issues:

1. **"No module named 'torch'"**: Install PyTorch
   ```bash
   pip install torch torchvision
   ```

2. **"Model weights not found"**: You need the `.pth` file from the project owner

3. **"Database connection failed"**: Check your MySQL credentials in `.env`

4. **"GEMINI_API_KEY not set"**: Get a Gemini API key and add it to `.env`

5. **"LLM error: Gemini"**: Your API key might be invalid or you've exceeded the quota

### Testing the Setup:

1. **Test Backend**: Visit http://localhost:8000/docs
2. **Test Database**: Check if admin user was created
3. **Test AI Model**: Upload a test image
4. **Test LLM**: Try the chat feature

## 📞 Need Help?

If you encounter issues:
1. Check the error logs in the terminal
2. Verify all environment variables are set correctly
3. Ensure MySQL is running and accessible
4. Confirm all API keys are valid
5. Contact the project owner for missing model files

## 🔒 Security Notes

- Never commit your `.env` file to version control
- Keep your API keys secret
- Use strong passwords for database and admin accounts
- In production, use more secure JWT secret keys

## 🤝 Next Steps for Collaborators

Once your environment is set up:

1. **Read the collaboration guidelines** in [COLLABORATORS.md](./COLLABORATORS.md)
2. **Add yourself to the collaborators list** in that file
3. **Review the codebase** and familiarize yourself with the project structure
4. **Check open issues** on GitHub to find areas where you can contribute
5. **Join discussions** to stay updated on project development

Happy coding! 🎉