# Git Context Detector Skill

This skill automatically detects the git context for a repository, including the MR/PR provider, repository identifiers, and current branch.

## Capabilities

This skill enables Claude Code to:
1. Detect the MR/PR provider from configuration or remote URL
2. Parse repository information from git remotes
3. Get the current working branch
4. Extract project/workspace identifiers for API calls

## Activation

This skill is activated when:
- Any MR/PR analysis is requested
- User asks about current git context
- The `/analyze-mr` command is run

## Detection Flow

### Step 1: Read Provider Configuration

Check `.env` file for `MR_PROVIDER`:

```bash
# Read from .env
grep "^MR_PROVIDER=" .env | cut -d'=' -f2
```

Expected values: `gitlab` or `bitbucket`

If not found, proceed to auto-detection.

### Step 2: Auto-detect from Remote URL

```bash
git remote get-url origin
```

Parse the URL to detect provider:

**GitLab Patterns:**
```
# SSH
git@gitlab.com:group/project.git
git@gitlab.example.com:group/subgroup/project.git

# HTTPS
https://gitlab.com/group/project.git
https://gitlab.example.com/group/subgroup/project.git
```

**Bitbucket Patterns:**
```
# SSH
git@bitbucket.org:workspace/repo.git
git@bitbucket.example.com:workspace/repo.git

# HTTPS
https://bitbucket.org/workspace/repo.git
https://username@bitbucket.org/workspace/repo.git
```

### Step 3: Extract Repository Identifiers

**For GitLab:**
```typescript
interface GitLabContext {
  provider: "gitlab";
  projectId: string;    // "group/subgroup/project" or numeric ID
  host: string;         // "gitlab.com" or self-hosted URL
}
```

Parsing logic:
```javascript
// From: git@gitlab.com:group/project.git
// Extract: group/project

const sshRegex = /git@([^:]+):(.+)\.git/;
const httpsRegex = /https?:\/\/([^\/]+)\/(.+)\.git/;

function parseGitLabUrl(url) {
  let match = url.match(sshRegex) || url.match(httpsRegex);
  if (match) {
    return {
      host: match[1],
      projectId: match[2]
    };
  }
}
```

**For Bitbucket:**
```typescript
interface BitbucketContext {
  provider: "bitbucket";
  workspace: string;    // Team or user workspace
  repoSlug: string;     // Repository name
  host: string;         // "bitbucket.org" or self-hosted URL
}
```

Parsing logic:
```javascript
// From: git@bitbucket.org:workspace/repo.git
// Extract: workspace, repo

const sshRegex = /git@([^:]+):([^\/]+)\/(.+)\.git/;
const httpsRegex = /https?:\/\/(?:[^@]+@)?([^\/]+)\/([^\/]+)\/(.+)\.git/;

function parseBitbucketUrl(url) {
  let match = url.match(sshRegex);
  if (match) {
    return {
      host: match[1],
      workspace: match[2],
      repoSlug: match[3]
    };
  }
  match = url.match(httpsRegex);
  if (match) {
    return {
      host: match[1],
      workspace: match[2],
      repoSlug: match[3]
    };
  }
}
```

### Step 4: Get Current Branch

```bash
git branch --show-current
```

Or fallback:
```bash
git rev-parse --abbrev-ref HEAD
```

### Step 5: Validate Context

Before returning, validate:
1. Branch name is not empty
2. Provider is recognized
3. Required identifiers are present

## Output Format

```typescript
interface GitContext {
  provider: "gitlab" | "bitbucket";
  branch: string;

  // GitLab specific
  projectId?: string;
  gitlabHost?: string;

  // Bitbucket specific
  workspace?: string;
  repoSlug?: string;
  bitbucketHost?: string;

  // Metadata
  remoteUrl: string;
  detectionMethod: "config" | "auto";
}
```

Example output:
```json
{
  "provider": "gitlab",
  "branch": "feature/add-login",
  "projectId": "mygroup/myproject",
  "gitlabHost": "gitlab.com",
  "remoteUrl": "git@gitlab.com:mygroup/myproject.git",
  "detectionMethod": "auto"
}
```

## URL Pattern Reference

### GitLab URL Formats

| Format | Example |
|--------|---------|
| SSH | `git@gitlab.com:group/project.git` |
| SSH (subgroup) | `git@gitlab.com:group/sub/project.git` |
| HTTPS | `https://gitlab.com/group/project.git` |
| HTTPS (token) | `https://oauth2:token@gitlab.com/group/project.git` |
| Self-hosted | `git@git.company.com:team/project.git` |

### Bitbucket URL Formats

| Format | Example |
|--------|---------|
| SSH | `git@bitbucket.org:workspace/repo.git` |
| HTTPS | `https://bitbucket.org/workspace/repo.git` |
| HTTPS (auth) | `https://user@bitbucket.org/workspace/repo.git` |
| Self-hosted | `git@bitbucket.company.com:team/repo.git` |

## Error Handling

### No Git Repository
```
Error: Not a git repository
Solution: Initialize git or navigate to a git repository
Command: git init
```

### No Remote Configured
```
Error: No remote 'origin' found
Solution: Add a remote or specify provider manually
Command: git remote add origin <url>
```

### Unknown Provider
```
Error: Could not detect provider from URL
Solution: Set MR_PROVIDER in .env file
Values: gitlab or bitbucket
```

### Detached HEAD
```
Warning: HEAD is detached
Solution: Checkout a branch or specify branch name
Command: git checkout <branch>
```

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `MR_PROVIDER` | Force provider (gitlab/bitbucket) | No |
| `GITLAB_URL` | Custom GitLab instance URL | No |
| `BITBUCKET_URL` | Custom Bitbucket instance URL | No |

## Usage Example

```markdown
# In a command or skill

1. Activate git-context-detector skill
2. Get context:
   - Provider: gitlab
   - Branch: feature/add-auth
   - Project: mycompany/backend

3. Use context to call appropriate MCP tools:
   - gitlab_find_mr_by_branch("mycompany/backend", "feature/add-auth")
```

## Integration

This skill is used by:
- `/analyze-mr` command
- `mr-analyzer` skill
- Any workflow needing git repository context

## Caching

Context is detected fresh each time to ensure accuracy. No caching is performed since:
- Branch can change frequently
- Remote URL might be updated
- Configuration might change
