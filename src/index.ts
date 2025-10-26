#!/usr/bin/env node

/**
 * Django SaaS MCP Server
 * 
 * Provides autonomous assistance for Django development by:
 * - Monitoring Django project files for changes
 * - Detecting common Django patterns and issues
 * - Offering proactive development suggestions
 * - Exposing tools for Django-specific operations
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { watch, FSWatcher } from 'chokidar';
import { existsSync, readFileSync, statSync } from 'fs';
import { join, relative, basename } from 'path';

// Server configuration
const server = new McpServer({
  name: 'django-saas-assistant',
  version: '2.0.0', // Upgraded with AI capabilities
});

let fileWatcher: FSWatcher | null = null;
let projectPath: string = process.cwd();
let monitoredFiles: Map<string, { size: number; modified: number }> = new Map();

/**
 * Initialize Django project monitoring
 */
function initializeMonitoring(path: string) {
  if (fileWatcher) {
    fileWatcher.close();
  }

  projectPath = path;
  
  // Watch Django-specific files
  fileWatcher = watch([
    join(path, '**/*.py'),
    join(path, '**/settings.py'),
    join(path, '**/models.py'),
    join(path, '**/views.py'),
    join(path, '**/urls.py'),
    join(path, '**/templates/**/*.html'),
    join(path, '**/requirements*.txt'),
    join(path, 'manage.py'),
  ], {
    ignored: [
      '**/node_modules/**',
      '**/__pycache__/**',
      '**/venv/**',
      '**/env/**',
      '**/*.pyc',
      '**/build/**',
      '**/dist/**',
    ],
    persistent: true,
    ignoreInitial: false,
  });

  fileWatcher
    .on('add', (filePath) => {
      const stats = statSync(filePath);
      monitoredFiles.set(filePath, {
        size: stats.size,
        modified: stats.mtimeMs,
      });
      logToStderr(`Monitoring: ${relative(projectPath, filePath)}`);
    })
    .on('change', (filePath) => {
      const stats = statSync(filePath);
      monitoredFiles.set(filePath, {
        size: stats.size,
        modified: stats.mtimeMs,
      });
      logToStderr(`Changed: ${relative(projectPath, filePath)}`);
    })
    .on('unlink', (filePath) => {
      monitoredFiles.delete(filePath);
      logToStderr(`Removed: ${relative(projectPath, filePath)}`);
    });

  logToStderr(`Django project monitoring initialized at: ${path}`);
}

/**
 * Analyze Django project structure
 */
function analyzeProjectStructure(path: string): {
  hasDjango: boolean;
  apps: string[];
  hasSettings: boolean;
  hasManagePy: boolean;
  issues: string[];
} {
  const result = {
    hasDjango: false,
    apps: [] as string[],
    hasSettings: false,
    hasManagePy: false,
    issues: [] as string[],
  };

  // Check for manage.py
  const managePyPath = join(path, 'manage.py');
  if (existsSync(managePyPath)) {
    result.hasManagePy = true;
    result.hasDjango = true;
  }

  // Look for settings.py
  const files = Array.from(monitoredFiles.keys());
  const settingsFiles = files.filter(f => f.endsWith('settings.py'));
  if (settingsFiles.length > 0) {
    result.hasSettings = true;
    result.hasDjango = true;
  }

  // Identify Django apps (directories with models.py or apps.py)
  const appFiles = files.filter(f => basename(f) === 'apps.py' || basename(f) === 'models.py');
  const appDirs = new Set(appFiles.map(f => relative(path, f).split('/')[0]));
  result.apps = Array.from(appDirs);

  // Check for common issues
  if (!result.hasManagePy && result.hasSettings) {
    result.issues.push('Settings file found but manage.py is missing');
  }

  if (result.apps.length === 0 && result.hasDjango) {
    result.issues.push('No Django apps detected in the project');
  }

  return result;
}

/**
 * Detect common Django issues in a file
 */
function detectDjangoIssues(filePath: string): string[] {
  const issues: string[] = [];
  
  try {
    const content = readFileSync(filePath, 'utf-8');
    const fileName = basename(filePath);

    // Check models.py for common issues
    if (fileName === 'models.py') {
      if (content.includes('class') && !content.includes('from django.db import models')) {
        issues.push('Missing Django models import');
      }
      if (content.includes('Model)') && !content.match(/class\s+\w+\(models\.Model\):/)) {
        issues.push('Potential model class definition issue');
      }
    }

    // Check views.py for common issues
    if (fileName === 'views.py') {
      if (!content.includes('from django')) {
        issues.push('No Django imports found in views');
      }
    }

    // Check settings.py for security issues
    if (fileName === 'settings.py') {
      if (content.includes('DEBUG = True') && content.includes('ALLOWED_HOSTS = []')) {
        issues.push('DEBUG is True with empty ALLOWED_HOSTS (security risk)');
      }
      if (content.match(/SECRET_KEY\s*=\s*['"][^'"]{20,}['"]/)) {
        issues.push('Hardcoded SECRET_KEY detected (security risk)');
      }
    }

    // Check for missing migrations
    if (fileName === 'models.py' && content.includes('class')) {
      const migrationPath = join(filePath, '..', 'migrations');
      if (!existsSync(migrationPath)) {
        issues.push('Models defined but migrations directory missing');
      }
    }

  } catch (error) {
    // Silently handle read errors
  }

  return issues;
}

/**
 * Safe logging to stderr (required for stdio MCP servers)
 */
function logToStderr(message: string) {
  console.error(`[Django MCP] ${new Date().toISOString()}: ${message}`);
}

// Register Tools

/**
 * Tool: Set monitoring path
 */
server.registerTool(
  'set_django_project_path',
  {
    title: 'Set Django Project Path',
    description: 'Set the path to the Django project to monitor',
    inputSchema: {
      path: z.string().describe('Absolute path to Django project directory'),
    },
    outputSchema: {
      success: z.boolean(),
      message: z.string(),
      monitoringActive: z.boolean(),
    },
  },
  async ({ path }) => {
    try {
      if (!existsSync(path)) {
        const output = {
          success: false,
          message: `Path does not exist: ${path}`,
          monitoringActive: false,
        };
        return {
          content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
          structuredContent: output,
        };
      }

      initializeMonitoring(path);
      const output = {
        success: true,
        message: `Now monitoring Django project at: ${path}`,
        monitoringActive: true,
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        structuredContent: output,
      };
    } catch (error) {
      const output = {
        success: false,
        message: `Error: ${error instanceof Error ? error.message : String(error)}`,
        monitoringActive: false,
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        structuredContent: output,
      };
    }
  }
);

/**
 * Tool: Analyze Django project
 */
server.registerTool(
  'analyze_django_project',
  {
    title: 'Analyze Django Project',
    description: 'Analyze the current Django project structure and detect issues',
    inputSchema: {},
    outputSchema: {
      projectPath: z.string(),
      hasDjango: z.boolean(),
      apps: z.array(z.string()),
      hasSettings: z.boolean(),
      hasManagePy: z.boolean(),
      issues: z.array(z.string()),
      fileCount: z.number(),
    },
  },
  async () => {
    const analysis = analyzeProjectStructure(projectPath);
    const output = {
      projectPath,
      ...analysis,
      fileCount: monitoredFiles.size,
    };
    return {
      content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
      structuredContent: output,
    };
  }
);

/**
 * Tool: Check file for Django issues
 */
server.registerTool(
  'check_django_file',
  {
    title: 'Check Django File',
    description: 'Check a specific Django file for common issues and patterns',
    inputSchema: {
      filePath: z.string().describe('Relative or absolute path to the file'),
    },
    outputSchema: {
      filePath: z.string(),
      exists: z.boolean(),
      issues: z.array(z.string()),
      suggestions: z.array(z.string()),
    },
  },
  async ({ filePath }) => {
    const absolutePath = filePath.startsWith('/') || filePath.match(/^[A-Z]:/)
      ? filePath
      : join(projectPath, filePath);

    if (!existsSync(absolutePath)) {
      const output = {
        filePath: absolutePath,
        exists: false,
        issues: ['File does not exist'],
        suggestions: [],
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        structuredContent: output,
      };
    }

    const issues = detectDjangoIssues(absolutePath);
    const suggestions: string[] = [];

    // Generate suggestions based on issues
    if (issues.includes('Missing Django models import')) {
      suggestions.push('Add: from django.db import models');
    }
    if (issues.includes('No Django imports found in views')) {
      suggestions.push('Consider adding Django view imports (e.g., from django.views import View)');
    }

    const output = {
      filePath: absolutePath,
      exists: true,
      issues,
      suggestions,
    };
    return {
      content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
      structuredContent: output,
    };
  }
);

/**
 * Tool: List monitored files
 */
server.registerTool(
  'list_monitored_files',
  {
    title: 'List Monitored Files',
    description: 'List all Django files currently being monitored',
    inputSchema: {
      pattern: z.string().optional().describe('Optional filter pattern (e.g., "models.py", "views")'),
    },
    outputSchema: {
      totalFiles: z.number(),
      files: z.array(z.object({
        path: z.string(),
        relativePath: z.string(),
        size: z.number(),
        lastModified: z.string(),
      })),
    },
  },
  async ({ pattern }) => {
    let files = Array.from(monitoredFiles.entries());

    if (pattern) {
      files = files.filter(([path]) => path.includes(pattern));
    }

    const fileList = files.map(([path, info]) => ({
      path,
      relativePath: relative(projectPath, path),
      size: info.size,
      lastModified: new Date(info.modified).toISOString(),
    }));

    const output = {
      totalFiles: fileList.length,
      files: fileList,
    };
    return {
      content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
      structuredContent: output,
    };
  }
);

// ========================================
// AI-POWERED TOOLS
// ========================================

/**
 * Tool: AI-Powered Code Analysis
 */
server.registerTool(
  'ai_analyze_code',
  {
    title: 'AI Code Analysis',
    description: 'Use AI to analyze Django code quality, patterns, and best practices',
    inputSchema: {
      filePath: z.string().describe('Path to Django file to analyze'),
      analysisType: z.enum(['quality', 'security', 'performance', 'best-practices', 'all'])
        .optional()
        .describe('Type of analysis to perform'),
    },
    outputSchema: {
      analysis: z.string(),
      issues: z.array(z.object({
        severity: z.enum(['critical', 'high', 'medium', 'low', 'info']),
        category: z.string(),
        description: z.string(),
        suggestion: z.string(),
      })),
      score: z.number().optional(),
    },
  },
  async ({ filePath, analysisType = 'all' }) => {
    try {
      const absolutePath = filePath.startsWith('/') || filePath.match(/^[A-Z]:/)
        ? filePath
        : join(projectPath, filePath);

      if (!existsSync(absolutePath)) {
        const output = {
          analysis: 'File not found',
          issues: [{
            severity: 'critical' as const,
            category: 'file-system',
            description: `File does not exist: ${absolutePath}`,
            suggestion: 'Verify the file path is correct',
          }],
        };
        return {
          content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
          structuredContent: output,
        };
      }

      const code = readFileSync(absolutePath, 'utf-8');
      const fileName = basename(absolutePath);

      // Use AI to analyze the code
      const prompt = `You are a Django expert. Analyze this ${fileName} file for ${analysisType === 'all' ? 'code quality, security, performance, and best practices' : analysisType}.

File: ${fileName}
Code:
\`\`\`python
${code}
\`\`\`

Provide:
1. Overall analysis
2. Specific issues with severity (critical/high/medium/low/info)
3. Each issue should have: category, description, and suggestion
4. A code quality score (0-100)

Format as JSON:
{
  "analysis": "overall analysis here",
  "issues": [
    {
      "severity": "high",
      "category": "security",
      "description": "issue description",
      "suggestion": "how to fix"
    }
  ],
  "score": 85
}`;

      const response = await server.server.createMessage({
        messages: [{
          role: 'user',
          content: { type: 'text', text: prompt },
        }],
        maxTokens: 2000,
      });

      const aiResponse = response.content.type === 'text' ? response.content.text : '';
      
      // Try to parse JSON from AI response
      let output;
      try {
        // Extract JSON from markdown code blocks if present
        const jsonMatch = aiResponse.match(/```json\s*([\s\S]*?)\s*```/) || 
                         aiResponse.match(/```\s*([\s\S]*?)\s*```/);
        const jsonText = jsonMatch ? jsonMatch[1] : aiResponse;
        output = JSON.parse(jsonText);
      } catch {
        // Fallback if AI doesn't return valid JSON
        output = {
          analysis: aiResponse,
          issues: [],
          score: undefined,
        };
      }

      return {
        content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        structuredContent: output,
      };
    } catch (error) {
      const output = {
        analysis: `Error during analysis: ${error instanceof Error ? error.message : String(error)}`,
        issues: [],
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        structuredContent: output,
      };
    }
  }
);

/**
 * Tool: PRD Parser
 */
server.registerTool(
  'parse_prd',
  {
    title: 'Parse PRD with AI',
    description: 'Use AI to break down a Product Requirements Document into actionable Django development tasks',
    inputSchema: {
      prdPath: z.string().optional().describe('Path to PRD file'),
      prdText: z.string().optional().describe('PRD text content'),
      projectType: z.enum(['new-project', 'feature-addition', 'refactor']).optional(),
    },
    outputSchema: {
      summary: z.string(),
      apps: z.array(z.object({
        name: z.string(),
        description: z.string(),
        models: z.array(z.string()),
        views: z.array(z.string()),
        urls: z.array(z.string()),
      })),
      tasks: z.array(z.object({
        id: z.number(),
        title: z.string(),
        description: z.string(),
        type: z.string(),
        priority: z.enum(['critical', 'high', 'medium', 'low']),
        estimatedHours: z.number(),
        dependencies: z.array(z.number()),
      })),
      technicalNotes: z.string(),
    },
  },
  async ({ prdPath, prdText, projectType = 'feature-addition' }) => {
    try {
      let prdContent = prdText || '';
      
      if (prdPath && !prdContent) {
        const absolutePath = prdPath.startsWith('/') || prdPath.match(/^[A-Z]:/)
          ? prdPath
          : join(projectPath, prdPath);
        
        if (existsSync(absolutePath)) {
          prdContent = readFileSync(absolutePath, 'utf-8');
        }
      }

      if (!prdContent) {
        const output = {
          summary: 'No PRD content provided',
          apps: [],
          tasks: [],
          technicalNotes: 'Please provide either prdPath or prdText',
        };
        return {
          content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
          structuredContent: output,
        };
      }

      const prompt = `You are a Django technical lead. Analyze this Product Requirements Document and break it down into a detailed Django implementation plan.

Project Type: ${projectType}

PRD:
${prdContent}

Provide a comprehensive breakdown:
1. Summary of requirements
2. Django apps needed (name, description, models, views, URLs)
3. Detailed tasks with:
   - Sequential task IDs
   - Clear titles and descriptions
   - Task type (model, view, template, api, config, testing, etc.)
   - Priority (critical/high/medium/low)
   - Estimated hours
   - Dependencies (array of task IDs)
4. Technical notes and considerations

Format as JSON:
{
  "summary": "brief overview",
  "apps": [
    {
      "name": "users",
      "description": "User management",
      "models": ["User", "Profile"],
      "views": ["UserListView", "ProfileUpdateView"],
      "urls": ["/users/", "/profile/"]
    }
  ],
  "tasks": [
    {
      "id": 1,
      "title": "Create User model",
      "description": "detailed description",
      "type": "model",
      "priority": "high",
      "estimatedHours": 4,
      "dependencies": []
    }
  ],
  "technicalNotes": "important technical considerations"
}`;

      const response = await server.server.createMessage({
        messages: [{
          role: 'user',
          content: { type: 'text', text: prompt },
        }],
        maxTokens: 3000,
      });

      const aiResponse = response.content.type === 'text' ? response.content.text : '';
      
      let output;
      try {
        const jsonMatch = aiResponse.match(/```json\s*([\s\S]*?)\s*```/) || 
                         aiResponse.match(/```\s*([\s\S]*?)\s*```/);
        const jsonText = jsonMatch ? jsonMatch[1] : aiResponse;
        output = JSON.parse(jsonText);
      } catch {
        output = {
          summary: aiResponse,
          apps: [],
          tasks: [],
          technicalNotes: 'Could not parse structured response',
        };
      }

      return {
        content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        structuredContent: output,
      };
    } catch (error) {
      const output = {
        summary: `Error parsing PRD: ${error instanceof Error ? error.message : String(error)}`,
        apps: [],
        tasks: [],
        technicalNotes: '',
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        structuredContent: output,
      };
    }
  }
);

/**
 * Tool: Code Generator
 */
server.registerTool(
  'generate_django_code',
  {
    title: 'Generate Django Code',
    description: 'Use AI to generate Django models, views, serializers, or other components from descriptions',
    inputSchema: {
      componentType: z.enum(['model', 'view', 'serializer', 'form', 'admin', 'test', 'api-endpoint']),
      description: z.string().describe('Description of what to generate'),
      appName: z.string().describe('Django app name'),
      additionalContext: z.string().optional().describe('Additional context or requirements'),
    },
    outputSchema: {
      code: z.string(),
      filename: z.string(),
      imports: z.array(z.string()),
      instructions: z.string(),
      relatedFiles: z.array(z.object({
        path: z.string(),
        description: z.string(),
        code: z.string().optional(),
      })),
    },
  },
  async ({ componentType, description, appName, additionalContext }) => {
    try {
      const prompt = `You are a Django expert. Generate production-ready Django code.

Component Type: ${componentType}
App Name: ${appName}
Description: ${description}
${additionalContext ? `Additional Context: ${additionalContext}` : ''}

Generate:
1. Clean, well-documented Django ${componentType} code
2. All necessary imports
3. Filename where this should be saved
4. Step-by-step instructions for integration
5. Any related files that need to be created/updated

Follow Django best practices:
- Use proper model field types and validators
- Include docstrings
- Use Django's built-in features
- Follow PEP 8
- Add comments for complex logic
- Include type hints where appropriate

Format as JSON:
{
  "code": "the generated code here",
  "filename": "models.py",
  "imports": ["from django.db import models"],
  "instructions": "1. Add to models.py\\n2. Run makemigrations\\n3. ...",
  "relatedFiles": [
    {
      "path": "admin.py",
      "description": "Admin registration",
      "code": "optional code to add"
    }
  ]
}`;

      const response = await server.server.createMessage({
        messages: [{
          role: 'user',
          content: { type: 'text', text: prompt },
        }],
        maxTokens: 2500,
      });

      const aiResponse = response.content.type === 'text' ? response.content.text : '';
      
      let output;
      try {
        const jsonMatch = aiResponse.match(/```json\s*([\s\S]*?)\s*```/) || 
                         aiResponse.match(/```\s*([\s\S]*?)\s*```/);
        const jsonText = jsonMatch ? jsonMatch[1] : aiResponse;
        output = JSON.parse(jsonText);
      } catch {
        // Fallback: extract code blocks manually
        const codeMatch = aiResponse.match(/```python\s*([\s\S]*?)\s*```/);
        output = {
          code: codeMatch ? codeMatch[1] : aiResponse,
          filename: `${appName}/${componentType}s.py`,
          imports: [],
          instructions: 'See generated code above',
          relatedFiles: [],
        };
      }

      return {
        content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        structuredContent: output,
      };
    } catch (error) {
      const output = {
        code: '',
        filename: '',
        imports: [],
        instructions: `Error: ${error instanceof Error ? error.message : String(error)}`,
        relatedFiles: [],
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        structuredContent: output,
      };
    }
  }
);

/**
 * Tool: Smart Suggestions
 */
server.registerTool(
  'suggest_improvements',
  {
    title: 'AI Django Best Practice Suggestions',
    description: 'Get AI-powered suggestions for Django best practices based on project analysis',
    inputSchema: {
      scope: z.enum(['project', 'app', 'file']).describe('Scope of suggestions'),
      target: z.string().optional().describe('App name or file path if scope is app/file'),
      focus: z.enum(['all', 'performance', 'security', 'scalability', 'maintainability', 'testing'])
        .optional(),
    },
    outputSchema: {
      suggestions: z.array(z.object({
        category: z.string(),
        priority: z.enum(['critical', 'high', 'medium', 'low']),
        title: z.string(),
        description: z.string(),
        implementation: z.string(),
        benefits: z.array(z.string()),
        effort: z.enum(['low', 'medium', 'high']),
      })),
      summary: z.string(),
    },
  },
  async ({ scope, target, focus = 'all' }) => {
    try {
      // Gather context based on scope
      let context = '';
      
      if (scope === 'project') {
        const analysis = analyzeProjectStructure(projectPath);
        context = `Project Structure:
- Django Apps: ${analysis.apps.join(', ') || 'None'}
- Has settings.py: ${analysis.hasSettings}
- Has manage.py: ${analysis.hasManagePy}
- Total monitored files: ${monitoredFiles.size}
- Issues: ${analysis.issues.join(', ') || 'None'}`;
      } else if (scope === 'file' && target) {
        const absolutePath = target.startsWith('/') || target.match(/^[A-Z]:/)
          ? target
          : join(projectPath, target);
        
        if (existsSync(absolutePath)) {
          const code = readFileSync(absolutePath, 'utf-8');
          context = `File: ${basename(absolutePath)}\n\nCode:\n${code.substring(0, 5000)}`;
        }
      } else if (scope === 'app' && target) {
        context = `Django App: ${target}`;
      }

      const prompt = `You are a Django expert consultant. Provide actionable suggestions for Django best practices.

Scope: ${scope}
${target ? `Target: ${target}` : ''}
Focus Area: ${focus}

Context:
${context}

Provide specific, actionable suggestions:
1. Category (performance, security, scalability, maintainability, testing, etc.)
2. Priority (critical/high/medium/low)
3. Clear title and description
4. Step-by-step implementation guide
5. Benefits of implementing
6. Effort required (low/medium/high)

Format as JSON:
{
  "suggestions": [
    {
      "category": "security",
      "priority": "high",
      "title": "Enable CSRF protection",
      "description": "detailed explanation",
      "implementation": "1. Step one\\n2. Step two...",
      "benefits": ["benefit 1", "benefit 2"],
      "effort": "low"
    }
  ],
  "summary": "Overall assessment and top priorities"
}`;

      const response = await server.server.createMessage({
        messages: [{
          role: 'user',
          content: { type: 'text', text: prompt },
        }],
        maxTokens: 2500,
      });

      const aiResponse = response.content.type === 'text' ? response.content.text : '';
      
      let output;
      try {
        const jsonMatch = aiResponse.match(/```json\s*([\s\S]*?)\s*```/) || 
                         aiResponse.match(/```\s*([\s\S]*?)\s*```/);
        const jsonText = jsonMatch ? jsonMatch[1] : aiResponse;
        output = JSON.parse(jsonText);
      } catch {
        output = {
          suggestions: [],
          summary: aiResponse,
        };
      }

      return {
        content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        structuredContent: output,
      };
    } catch (error) {
      const output = {
        suggestions: [],
        summary: `Error: ${error instanceof Error ? error.message : String(error)}`,
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        structuredContent: output,
      };
    }
  }
);

/**
 * Tool: AI Bug Fixer
 */
server.registerTool(
  'fix_django_issue',
  {
    title: 'AI Bug Fixer',
    description: 'Use AI to analyze Django issues and suggest fixes',
    inputSchema: {
      filePath: z.string().describe('File with the issue'),
      issueDescription: z.string().describe('Description of the bug or issue'),
      errorMessage: z.string().optional().describe('Error message if available'),
      includeTests: z.boolean().optional().describe('Include test suggestions'),
    },
    outputSchema: {
      diagnosis: z.string(),
      rootCause: z.string(),
      fixes: z.array(z.object({
        approach: z.string(),
        difficulty: z.enum(['easy', 'moderate', 'complex']),
        code: z.string(),
        explanation: z.string(),
        risks: z.array(z.string()),
      })),
      preventionTips: z.array(z.string()),
      testSuggestions: z.string().optional(),
    },
  },
  async ({ filePath, issueDescription, errorMessage, includeTests = false }) => {
    try {
      const absolutePath = filePath.startsWith('/') || filePath.match(/^[A-Z]:/)
        ? filePath
        : join(projectPath, filePath);

      let code = '';
      if (existsSync(absolutePath)) {
        code = readFileSync(absolutePath, 'utf-8');
      }

      const prompt = `You are a Django debugging expert. Analyze this issue and provide fixes.

File: ${basename(absolutePath)}
Issue: ${issueDescription}
${errorMessage ? `Error Message: ${errorMessage}` : ''}

${code ? `Current Code:\n\`\`\`python\n${code}\n\`\`\`` : ''}

Provide:
1. Diagnosis of the problem
2. Root cause analysis
3. Multiple fix approaches (easy to complex)
4. Each fix should include:
   - Approach description
   - Difficulty level
   - Complete corrected code
   - Detailed explanation
   - Potential risks
5. Prevention tips for avoiding this in the future
${includeTests ? '6. Test suggestions to prevent regression' : ''}

Format as JSON:
{
  "diagnosis": "what's wrong",
  "rootCause": "why it's happening",
  "fixes": [
    {
      "approach": "Quick fix using...",
      "difficulty": "easy",
      "code": "corrected code here",
      "explanation": "detailed explanation",
      "risks": ["potential risk 1"]
    }
  ],
  "preventionTips": ["tip 1", "tip 2"],
  "testSuggestions": "test code or description"
}`;

      const response = await server.server.createMessage({
        messages: [{
          role: 'user',
          content: { type: 'text', text: prompt },
        }],
        maxTokens: 2500,
      });

      const aiResponse = response.content.type === 'text' ? response.content.text : '';
      
      let output;
      try {
        const jsonMatch = aiResponse.match(/```json\s*([\s\S]*?)\s*```/) || 
                         aiResponse.match(/```\s*([\s\S]*?)\s*```/);
        const jsonText = jsonMatch ? jsonMatch[1] : aiResponse;
        output = JSON.parse(jsonText);
      } catch {
        output = {
          diagnosis: aiResponse,
          rootCause: 'Unable to parse structured response',
          fixes: [],
          preventionTips: [],
        };
      }

      return {
        content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        structuredContent: output,
      };
    } catch (error) {
      const output = {
        diagnosis: `Error analyzing issue: ${error instanceof Error ? error.message : String(error)}`,
        rootCause: '',
        fixes: [],
        preventionTips: [],
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        structuredContent: output,
      };
    }
  }
);

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  
  logToStderr('Django MCP Server started');
  logToStderr('Ready to assist with Django SaaS development');
  
  // Initialize monitoring of current directory by default
  initializeMonitoring(projectPath);
}

main().catch((error) => {
  logToStderr(`Fatal error: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
