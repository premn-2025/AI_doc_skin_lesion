# 👥 Collaborators & Contributors

This file tracks all collaborators and contributors to the AI Doctor - Skin Lesion Analysis Platform project.

## 📋 Current Collaborators

### Project Owner
- **[@premn-2025](https://github.com/premn-2025)** - Project Owner & Maintainer
  - Role: Lead Developer & System Architect
  - Contributions: Core platform development, ML model integration, infrastructure setup

### Active Collaborators
<!-- Add new collaborators below using the following format: -->
<!-- 
- **[@username](https://github.com/username)** - Role/Title
  - Joined: YYYY-MM-DD
  - Focus Areas: List areas of contribution
  - Key Contributions: Brief description
-->

---

## 🔧 How to Add a Collaborator

### For Repository Owners/Admins:

#### Method 1: Via GitHub Web Interface (Recommended)
1. Navigate to the repository: `https://github.com/premn-2025/AI_doc_skin_lesion`
2. Click on **Settings** (⚙️) in the top menu
3. In the left sidebar, click **Collaborators and teams**
4. Click the **Add people** button
5. Search for the GitHub username or email of the person you want to add
6. Select the appropriate permission level:
   - **Read**: View and clone the repository
   - **Triage**: Manage issues and pull requests without write access
   - **Write**: Push to the repository and manage issues/PRs
   - **Maintain**: Manage the repository without access to sensitive settings
   - **Admin**: Full access including settings and deletion
7. Click **Add [username] to this repository**
8. The user will receive an email invitation

#### Method 2: Via GitHub CLI
```bash
# Install GitHub CLI if you haven't already
# https://cli.github.com/

# Add a collaborator with write permission
gh api repos/premn-2025/AI_doc_skin_lesion/collaborators/USERNAME \
  -X PUT \
  -f permission=push

# Add a collaborator with admin permission
gh api repos/premn-2025/AI_doc_skin_lesion/collaborators/USERNAME \
  -X PUT \
  -f permission=admin
```

#### Method 3: Using Git with API
```bash
# Using curl with GitHub API (requires personal access token)
curl -X PUT \
  -H "Accept: application/vnd.github+json" \
  -H "Authorization: Bearer YOUR_GITHUB_TOKEN" \
  https://api.github.com/repos/premn-2025/AI_doc_skin_lesion/collaborators/USERNAME \
  -d '{"permission":"push"}'
```

### For New Collaborators:

Once you've been invited as a collaborator:

1. **Accept the Invitation**
   - Check your email for the invitation link
   - Or visit: `https://github.com/premn-2025/AI_doc_skin_lesion/invitations`
   - Click **Accept invitation**

2. **Clone the Repository**
   ```bash
   git clone https://github.com/premn-2025/AI_doc_skin_lesion.git
   cd AI_doc_skin_lesion
   ```

3. **Set Up Your Development Environment**
   - Follow the detailed setup guide in [`SETUP_FOR_COLLABORATORS.md`](./SETUP_FOR_COLLABORATORS.md)
   - Run the automated setup script for your OS:
     - **Windows**: `setup.bat`
     - **Mac/Linux**: `chmod +x setup.sh && ./setup.sh`

4. **Configure Git**
   ```bash
   # Set your Git identity
   git config user.name "Your Name"
   git config user.email "your.email@example.com"
   ```

5. **Create a Development Branch**
   ```bash
   # Always work on feature branches, not main
   git checkout -b feature/your-feature-name
   ```

6. **Add Yourself to This File**
   - Edit this `COLLABORATORS.md` file
   - Add your entry under "Active Collaborators"
   - Commit and push:
     ```bash
     git add COLLABORATORS.md
     git commit -m "docs: Add [Your Name] as collaborator"
     git push origin feature/your-feature-name
     ```
   - Create a pull request

---

## 🤝 Collaboration Guidelines

### Communication
- **Issues**: Use GitHub Issues for bug reports and feature requests
- **Pull Requests**: All code changes must go through PR review
- **Discussions**: Use GitHub Discussions for questions and ideas
- **Code Reviews**: At least one approval required before merging

### Development Workflow
1. **Always pull latest changes** before starting new work:
   ```bash
   git checkout main
   git pull origin main
   ```

2. **Create a feature branch** for your work:
   ```bash
   git checkout -b feature/descriptive-name
   # or
   git checkout -b bugfix/issue-description
   ```

3. **Make small, focused commits**:
   ```bash
   git add <files>
   git commit -m "type: brief description"
   ```
   
   Commit types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`

4. **Push your branch** and create a pull request:
   ```bash
   git push origin feature/your-branch-name
   ```

5. **Keep your branch updated** with main:
   ```bash
   git checkout main
   git pull origin main
   git checkout feature/your-branch-name
   git merge main
   ```

### Code Standards
- Follow existing code style and conventions
- Add tests for new features
- Update documentation for API changes
- Run tests before submitting PR:
  ```bash
  # Backend tests
  pytest backend/tests/
  
  # Frontend tests
  cd frontend-react && npm test
  ```

### Security & Best Practices
- **Never commit** sensitive data (API keys, passwords, `.env` files)
- **Keep dependencies updated** but test thoroughly
- **Document your changes** in code comments and commit messages
- **Respect user privacy** - handle medical data with care

---

## 🎯 Areas of Contribution

We welcome contributions in the following areas:

### 🔬 Machine Learning & AI
- Model improvements and optimization
- Training on additional datasets
- Performance benchmarking
- New ML features

### 💻 Backend Development
- API enhancements
- Database optimizations
- Security improvements
- Integration with external services

### 🎨 Frontend Development
- UI/UX improvements
- Responsive design enhancements
- Accessibility features
- Performance optimizations

### 📚 Documentation
- Code documentation
- User guides
- API documentation
- Tutorial creation

### 🧪 Testing & QA
- Unit tests
- Integration tests
- Bug fixes
- Quality assurance

### 🏗️ Infrastructure & DevOps
- CI/CD improvements
- Docker/deployment enhancements
- Monitoring and logging
- Cloud infrastructure

---

## 📞 Getting Help

If you need assistance as a collaborator:

1. **Check the documentation**:
   - [SETUP_FOR_COLLABORATORS.md](./SETUP_FOR_COLLABORATORS.md) - Environment setup
   - [README.md](./README.md) - Project overview
   - [SETUP_CHECKLIST.md](./SETUP_CHECKLIST.md) - Setup validation

2. **Search existing issues** before creating new ones

3. **Ask in discussions** for questions about the project

4. **Contact the project owner** for urgent matters or access issues

---

## 🎖️ Recognition

All contributors will be:
- Listed in this file with their contributions
- Credited in release notes for their work
- Mentioned in the project README acknowledgments

Thank you for contributing to the AI Doctor - Skin Lesion Analysis Platform! 🙏

---

## 📝 Adding Yourself as a Collaborator

When you become a collaborator, please add your information using this template:

```markdown
- **[@your-username](https://github.com/your-username)** - Your Role
  - Joined: YYYY-MM-DD
  - Focus Areas: Backend, Frontend, ML, Documentation, etc.
  - Key Contributions: Brief description of your main contributions
```

Example:
```markdown
- **[@johndoe](https://github.com/johndoe)** - Full Stack Developer
  - Joined: 2024-01-15
  - Focus Areas: Backend API, Frontend UI, Testing
  - Key Contributions: Implemented real-time chat feature, improved UI responsiveness
```
