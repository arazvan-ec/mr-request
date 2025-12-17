# MR Analyzer Plugin

A Claude Code plugin that analyzes Merge Request (GitLab) and Pull Request (Bitbucket) comments against SOLID, DDD, and Hexagonal Architecture principles.

## Features

- **Automatic Detection**: Detects provider, repository, and branch from git configuration
- **Multi-Provider Support**: Works with GitLab and Bitbucket (including self-hosted)
- **Architectural Analysis**: Reviews comments against SOLID, DDD, and Hexagonal principles
- **Smart Classification**: Categorizes comments by type and provides verdicts
- **Implementation Plans**: Generates detailed plans with code suggestions

## Installation

1. Clone or copy this plugin to your project:
   ```bash
   cp -r mr-analyzer-plugin /path/to/your/project/
   ```

2. Install MCP server dependencies:
   ```bash
   cd mr-analyzer-plugin/packages/mcp-gitlab && npm install && npm run build
   cd ../mcp-bitbucket && npm install && npm run build
   ```

3. Configure your credentials:
   ```bash
   cp .env.example .env
   # Edit .env with your credentials
   ```

## Configuration

### GitLab Setup

1. Generate a Personal Access Token:
   - Go to GitLab → Settings → Access Tokens
   - Create token with `api` scope

2. Configure `.env`:
   ```env
   MR_PROVIDER=gitlab
   GITLAB_TOKEN=glpat-xxxxxxxxxxxx
   GITLAB_URL=https://gitlab.com  # or your self-hosted URL
   ```

### Bitbucket Setup

1. Generate an App Password:
   - Go to Bitbucket → Settings → App passwords
   - Create password with `Pull requests: Read` permission

2. Configure `.env`:
   ```env
   MR_PROVIDER=bitbucket
   BITBUCKET_USERNAME=your-username
   BITBUCKET_APP_PASSWORD=xxxxxxxxxxxx
   BITBUCKET_URL=https://api.bitbucket.org/2.0
   ```

## Usage

### Initialize Configuration

```bash
/mr-init
```

This interactive command will:
- Detect your provider from git remote
- Guide you through credential setup
- Validate your configuration
- Create the `.env` file

### Analyze MR/PR

```bash
/analyze-mr
```

This command will:
1. Detect your current branch and associated MR/PR
2. Fetch all comments and code changes
3. Analyze comments against architectural principles
4. Generate `MR_{id}_plan.md` with:
   - Executive summary
   - Accepted changes with implementation plans
   - Rejected changes with justifications
   - Items requiring discussion
   - Next steps checklist

## Comment Classification

### Types

| Type | Description |
|------|-------------|
| ERROR | Bug, logic error, runtime issue |
| SECURITY | Security vulnerability, data exposure |
| ARCHITECTURE | Design pattern or principle violation |
| IMPROVEMENT | Enhancement suggestion |
| STYLE | Formatting, naming, documentation |
| NITPICK | Minor preference, non-essential |

### Verdicts

| Verdict | When Applied |
|---------|--------------|
| ACCEPT | Real bug, security issue, clear architectural violation |
| REJECT | Personal preference, already addressed, out of scope |
| NEEDS_DISCUSSION | Major architectural change, significant trade-offs |

## Architectural Principles

### SOLID

- **S**ingle Responsibility: One reason to change
- **O**pen/Closed: Open for extension, closed for modification
- **L**iskov Substitution: Subtypes substitutable for base types
- **I**nterface Segregation: Specific interfaces over general ones
- **D**ependency Inversion: Depend on abstractions

### DDD (Domain-Driven Design)

- Bounded Contexts
- Aggregates and Aggregate Roots
- Value Objects and Entities
- Domain Events
- Repositories

### Hexagonal Architecture

- Ports & Adapters pattern
- Domain independence from infrastructure
- Inward dependency direction

## Project Structure

```
mr-analyzer-plugin/
├── .claude-plugin/
│   └── plugin.json          # Plugin configuration
├── .mcp.json                 # MCP servers configuration
├── .env.example              # Environment template
├── README.md                 # This file
├── commands/
│   ├── analyze-mr.md         # /analyze-mr command
│   └── mr-init.md            # /mr-init command
├── agents/
│   ├── architecture-reviewer.md  # SOLID/DDD/Hex reviewer
│   └── comment-analyst.md        # Comment classifier
├── skills/
│   ├── mr-analyzer/
│   │   └── SKILL.md          # Core analysis skill
│   └── git-context-detector/
│       └── SKILL.md          # Git context detection
└── packages/
    ├── mcp-gitlab/           # GitLab MCP server
    │   ├── package.json
    │   ├── tsconfig.json
    │   └── src/
    │       └── index.ts
    └── mcp-bitbucket/        # Bitbucket MCP server
        ├── package.json
        ├── tsconfig.json
        └── src/
            └── index.ts
```

## MCP Tools

### GitLab Tools

| Tool | Description |
|------|-------------|
| `gitlab_find_mr_by_branch` | Find MR by source branch |
| `gitlab_get_mr_discussions` | Get MR comments/discussions |
| `gitlab_get_mr_diffs` | Get MR code changes |
| `gitlab_get_mr_details` | Get MR metadata |
| `gitlab_list_project_mrs` | List project MRs |

### Bitbucket Tools

| Tool | Description |
|------|-------------|
| `bitbucket_find_pr_by_branch` | Find PR by source branch |
| `bitbucket_get_pr_comments` | Get PR comments |
| `bitbucket_get_pr_diff` | Get PR code changes |
| `bitbucket_get_pr_details` | Get PR metadata |
| `bitbucket_list_pull_requests` | List repository PRs |

## Output Example

The `/analyze-mr` command generates a plan file like:

```markdown
# MR Analysis Plan - MR #123

## Executive Summary

**MR Title**: Add user authentication
**Branch**: feature/auth → main
**Author**: developer
**Analysis Date**: 2024-01-15

### Statistics
- Total Comments: 8
- Accepted: 3
- Rejected: 2
- Needs Discussion: 3

## Accepted Changes

### 1. [ARCHITECTURE] Missing dependency injection

**Original Comment**: "UserService creates its own repository..."
...

## Next Steps Checklist

- [ ] Implement dependency injection for UserService
- [ ] Add input validation for login endpoint
- [ ] Schedule discussion for caching strategy
```

## Troubleshooting

### "No MR found for branch"
- Ensure you're on a branch with an open MR/PR
- Check that your credentials have access to the repository

### "API authentication failed"
- Verify your token/password in `.env`
- Ensure the token has required permissions
- Check if the token has expired

### "Provider not detected"
- Set `MR_PROVIDER` explicitly in `.env`
- Ensure git remote is configured: `git remote -v`

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT License - See LICENSE file for details
