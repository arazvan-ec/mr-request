# MR Analyzer - Initialize Configuration

Initialize the MR Analyzer plugin configuration for the current project.

## Workflow

### Step 1: Check Existing Configuration

1. Check if `.env` file already exists in the project root
2. If it exists, ask the user if they want to:
   - Keep existing configuration
   - Update specific values
   - Replace entirely

### Step 2: Detect Provider (if possible)

Try to auto-detect the provider from the git remote URL:

```bash
git remote get-url origin
```

**Detection patterns**:
- Contains `gitlab.com` or `gitlab` → GitLab
- Contains `bitbucket.org` or `bitbucket` → Bitbucket
- Otherwise → Ask user to specify

### Step 3: Interactive Configuration

Guide the user through configuration based on the detected/selected provider:

#### For GitLab:

```
MR Analyzer Configuration - GitLab

1. GitLab URL [https://gitlab.com]:
   - Default: https://gitlab.com
   - For self-hosted: Enter your instance URL

2. Personal Access Token:
   - Generate at: {gitlab_url}/-/profile/personal_access_tokens
   - Required scopes: api, read_repository
   - Token: glpat-xxxx
```

#### For Bitbucket:

```
MR Analyzer Configuration - Bitbucket

1. Bitbucket URL [https://api.bitbucket.org/2.0]:
   - Default: https://api.bitbucket.org/2.0
   - For Bitbucket Server: Enter your instance API URL

2. Username:
   - Your Bitbucket username

3. App Password:
   - Generate at: https://bitbucket.org/account/settings/app-passwords/
   - Required permissions: Pull requests (read)
   - Password: xxxx
```

### Step 4: Validate Configuration

Before saving, validate the configuration:

**For GitLab**:
```bash
# Test API access
curl -H "PRIVATE-TOKEN: $GITLAB_TOKEN" "$GITLAB_URL/api/v4/user"
```

**For Bitbucket**:
```bash
# Test API access
curl -u "$BITBUCKET_USERNAME:$BITBUCKET_APP_PASSWORD" "$BITBUCKET_URL/user"
```

If validation fails, show the error and ask the user to re-enter credentials.

### Step 5: Generate .env File

Create the `.env` file with the following content:

```env
# MR Analyzer Configuration
# Generated on {date}

# Provider Configuration
MR_PROVIDER={gitlab|bitbucket}

# GitLab Configuration
GITLAB_TOKEN={token}
GITLAB_URL={url}

# Bitbucket Configuration
BITBUCKET_USERNAME={username}
BITBUCKET_APP_PASSWORD={password}
BITBUCKET_URL={url}

# Analysis Configuration
STRICT_SOLID_VALIDATION=true
DDD_PATTERN_CHECK=true
HEXAGONAL_VALIDATION=true
OUTPUT_DIR=.
```

### Step 6: Update .gitignore

Check if `.gitignore` exists and add `.env` if not already present:

```bash
# Check if .env is already in .gitignore
grep -q "^\.env$" .gitignore 2>/dev/null || echo ".env" >> .gitignore
```

### Step 7: Create .env.example (if not exists)

Copy the plugin's `.env.example` to the project root if the user wants to track the template in version control.

### Step 8: Verify MCP Servers

Check if the MCP servers are properly configured:

1. Verify `node_modules` exist or prompt for `npm install`
2. Check if TypeScript is compiled or run `npm run build`
3. Test MCP server initialization

### Step 9: Display Summary

```
✓ MR Analyzer Initialized Successfully!

Configuration Summary:
- Provider: {gitlab|bitbucket}
- URL: {api_url}
- User: {username}

Files Created/Updated:
- .env (configuration)
- .gitignore (updated to exclude .env)

Next Steps:
1. Run '/analyze-mr' to analyze the current branch's MR/PR
2. Ensure you're on a branch with an open MR/PR

Need help? Check the documentation at:
https://github.com/mr-analyzer/mr-analyzer-plugin
```

## Error Handling

- If git is not initialized, inform the user to run `git init` first
- If no remote is configured, ask for the provider manually
- If credentials are invalid, provide clear instructions to generate new ones
- If network is unavailable, allow saving config for later validation

## Interactive Prompts

The command should be interactive and guide the user with clear prompts:

1. "Which provider would you like to configure? (gitlab/bitbucket)"
2. "Enter your GitLab Personal Access Token:"
3. "Would you like to validate the configuration now? (y/n)"
4. "Configuration saved! Ready to analyze MRs."

## Security Notes

- Never echo sensitive tokens in full (mask with `***`)
- Always add `.env` to `.gitignore`
- Recommend using environment-specific tokens
- Suggest token rotation periodically
