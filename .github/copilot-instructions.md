<!-- Use this file to provide workspace-specific custom instructions to Copilot. For more details, visit https://code.visualstudio.com/docs/copilot/copilot-customization#_use-a-githubcopilotinstructionsmd-file -->

# MCP Server for Autonomous Django SaaS Development Assistance

This MCP server monitors Django SaaS project development and provides autonomous assistance through VS Code Copilot.

## Project Context
- **Type**: Model Context Protocol (MCP) Server  
- **Purpose**: Continuous background monitoring and autonomous assistance for Django development  
- **Target**: Django SaaS projects  
- **Language**: TypeScript  
- **Transport**: stdio (standard input/output)  

## Project Structure
```
.
├── src/
│   └── index.ts          # Main MCP server implementation
├── build/                # Compiled JavaScript output
├── .vscode/
│   └── mcp.json         # VS Code MCP configuration
├── .github/
│   └── copilot-instructions.md
├── package.json
├── tsconfig.json
├── README.md
├── QUICKSTART.md
└── .gitignore
```

## MCP Server Details

### Server Name
`django-saas-assistant`

### Available Tools
1. **set_django_project_path** - Sets the Django project directory to monitor
2. **analyze_django_project** - Analyzes project structure and detects issues  
3. **check_django_file** - Checks specific files for Django patterns and issues
4. **list_monitored_files** - Lists all files currently being monitored

### What It Monitors
- Python files (`**/*.py`)
- Django core files (settings, models, views, urls, manage.py)
- Templates (`**/templates/**/*.html`)
- Requirements files (`requirements*.txt`)

### What It Detects
- Missing Django imports
- Security issues (DEBUG=True, hardcoded SECRET_KEY)
- Missing migrations
- Incorrect model definitions
- Project structure issues

## Development Guidelines

### Code Standards
- Use TypeScript for type safety
- Log to stderr only (never stdout - stdio transport requirement)
- Follow MCP SDK patterns for tool registration
- Use Zod schemas for input/output validation

### File Watching
- Uses `chokidar` for efficient file monitoring
- Ignores: node_modules, __pycache__, venv, build, dist
- Monitors: All Django-related files in real-time

### Tool Implementation Pattern
```typescript
server.registerTool(
  'tool_name',
  {
    title: 'Display Name',
    description: 'What it does',
    inputSchema: { /* Zod schema */ },
    outputSchema: { /* Zod schema */ }
  },
  async (params) => {
    // Implementation
    return {
      content: [{ type: 'text', text: JSON.stringify(output) }],
      structuredContent: output
    };
  }
);
```

## Usage Instructions

### For Copilot Users
When assisting with this project, you can reference the MCP server tools:
- Use `#django-saas-assistant` to invoke server capabilities
- The server runs automatically in the background
- Tools are available through the MCP protocol

### Common Commands
```
@workspace Use #django-saas-assistant to monitor my Django project
@workspace Use #django-saas-assistant to analyze my Django project
@workspace Use #django-saas-assistant to check [file] for issues
@workspace Use #django-saas-assistant to list monitored files
```

## MCP Protocol Integration
- **SDK**: @modelcontextprotocol/sdk (TypeScript)
- **Transport**: StdioServerTransport  
- **Version**: 1.0.0
- **Protocol**: JSON-RPC 2.0 over stdio

## References
- [MCP Documentation](https://modelcontextprotocol.io/)
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)
- [Django Best Practices](https://docs.djangoproject.com/)

## Autonomous Operation
This server is designed to run continuously without user intervention:
- Starts automatically when VS Code opens
- Monitors file changes in real-time
- Detects issues proactively
- Provides suggestions through Copilot
- Logs all activity to stderr for debugging
