# 📦 Publishing Django MCP Server to npm

## 🎯 Pre-Publication Checklist

### 1. Update Package Information
Edit `package.json`:
- [ ] Change `@your-username/django-mcp-server` to your actual npm username
- [ ] Update `author` with your name and email
- [ ] Update repository URLs with your GitHub username
- [ ] Verify version is `2.0.0`

### 2. Create GitHub Repository (Required)
```bash
# Initialize git if not already done
git init

# Create .gitignore
echo "node_modules/" > .gitignore
echo "build/" >> .gitignore
echo "*.log" >> .gitignore
echo ".vscode/mcp.json" >> .gitignore

# Initial commit
git add .
git commit -m "feat: Initial release of Django MCP Server v2.0"

# Create GitHub repo and push
# Go to github.com and create new repository: django-mcp-server
git remote add origin https://github.com/YOUR-USERNAME/django-mcp-server.git
git branch -M main
git push -u origin main
```

### 3. Build and Test
```bash
# Clean build
npm run build

# Test locally
node build/index.js

# Verify no errors in build/
ls build/
```

### 4. Update Documentation
Edit `README.md`:
- [ ] Add installation badges
- [ ] Update GitHub URLs
- [ ] Add npm installation instructions
- [ ] Include contribution guidelines

---

## 🚀 Publishing Steps

### Step 1: Create npm Account
1. Go to https://www.npmjs.com/signup
2. Create account or login
3. Verify email

### Step 2: Login to npm
```bash
npm login
# Enter username, password, email
# Enter OTP if 2FA enabled
```

### Step 3: Verify Package
```bash
# Check what will be published
npm pack --dry-run

# Should include:
# - build/
# - README.md
# - LICENSE
# - package.json
```

### Step 4: Publish to npm
```bash
# First time publish (public package)
npm publish --access public

# Or if updating version
npm version patch  # 2.0.0 -> 2.0.1
npm publish
```

### Step 5: Verify Publication
```bash
# Check on npm
npm view @your-username/django-mcp-server

# Test installation
npm install -g @your-username/django-mcp-server
```

---

## 📋 Post-Publication

### 1. Add npm Badge to README
```markdown
[![npm version](https://badge.fury.io/js/%40your-username%2Fdjango-mcp-server.svg)](https://www.npmjs.com/package/@your-username/django-mcp-server)
[![downloads](https://img.shields.io/npm/dm/@your-username/django-mcp-server.svg)](https://www.npmjs.com/package/@your-username/django-mcp-server)
```

### 2. Create GitHub Release
1. Go to GitHub repository
2. Click "Releases" → "Create a new release"
3. Tag: `v2.0.0`
4. Title: `Django MCP Server v2.0.0`
5. Description: Copy from CHANGELOG (create one)
6. Publish release

### 3. Update VS Code Marketplace (Optional)
If you want to create a VS Code extension wrapper:
```bash
npm install -g @vscode/vsce
vsce package
vsce publish
```

---

## 🔄 Version Management

### Semantic Versioning
- **Major (3.0.0)**: Breaking changes
- **Minor (2.1.0)**: New features, backward compatible
- **Patch (2.0.1)**: Bug fixes

### Update Version
```bash
npm version patch   # 2.0.0 -> 2.0.1
npm version minor   # 2.0.0 -> 2.1.0
npm version major   # 2.0.0 -> 3.0.0

# Then publish
npm publish
```

---

## 📊 Distribution Options

### Option 1: npm Package (Recommended)
✅ Users install: `npm install -g @your-username/django-mcp-server`
✅ Auto-updates available
✅ Version management
✅ Easy to distribute

### Option 2: GitHub Releases
Users download from GitHub releases page

### Option 3: VS Code Extension
Package as VS Code extension for easier installation

---

## 🛠️ Installation Instructions for Users

Add to README:

```markdown
## Installation

### npm (Recommended)
\`\`\`bash
npm install -g @your-username/django-mcp-server
\`\`\`

### VS Code Setup
1. Create `.vscode/mcp.json`:
\`\`\`json
{
  "mcpServers": {
    "django-saas-assistant": {
      "command": "node",
      "args": [
        "/path/to/global/node_modules/@your-username/django-mcp-server/build/index.js"
      ],
      "transport": "stdio"
    }
  }
}
\`\`\`

2. Reload VS Code
3. Use in Copilot Chat: `@workspace Use #django-saas-a`
```

---

## 🔐 Security Considerations

### Before Publishing
- [ ] No API keys or secrets in code
- [ ] No personal data in test files
- [ ] Clean git history (no sensitive commits)
- [ ] Dependencies are secure (run `npm audit`)

```bash
# Check for vulnerabilities
npm audit

# Fix vulnerabilities
npm audit fix
```

---

## 📈 Monitoring & Analytics

### npm Stats
- Check downloads: https://www.npmjs.com/package/@your-username/django-mcp-server
- View stats: https://npm-stat.com/

### GitHub Stats
- Star count
- Issues opened
- Pull requests
- Contributors

---

## 🎯 Marketing Checklist

### Announce on:
- [ ] Twitter/X with #Django #MCP #Copilot
- [ ] Reddit r/django, r/vscode
- [ ] Dev.to blog post
- [ ] Hacker News Show HN
- [ ] Django Forum
- [ ] Python Weekly newsletter

### Create:
- [ ] Demo video on YouTube
- [ ] Tutorial blog post
- [ ] Documentation site (GitHub Pages)

---

## 🐛 Common Publishing Issues

### Issue: "Package already exists"
Solution: Change package name in `package.json`

### Issue: "npm login failed"
Solution: Check credentials, enable 2FA

### Issue: "Build files not included"
Solution: Check `.npmignore`, ensure `files` in `package.json`

### Issue: "Cannot publish scoped package"
Solution: Use `npm publish --access public`

---

## 📚 Resources

- [npm Publishing Guide](https://docs.npmjs.com/packages-and-modules/contributing-packages-to-the-registry)
- [Semantic Versioning](https://semver.org/)
- [MCP Specification](https://modelcontextprotocol.io/)
- [GitHub Releases Guide](https://docs.github.com/en/repositories/releasing-projects-on-github)

---

## ✅ Quick Publish Command

Once everything is ready:

```bash
# One-line publish
npm run build && npm publish --access public

# With version bump
npm version patch && npm run build && npm publish
```

---

**Ready to share your AI-powered Django assistant with the world!** 🚀🎉
