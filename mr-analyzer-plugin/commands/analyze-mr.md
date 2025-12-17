# MR Analyzer - Analyze Merge Request/Pull Request

Analyze the current branch's MR/PR comments against SOLID, DDD, and Hexagonal Architecture principles and generate an implementation plan.

## Workflow

### Step 1: Detect Git Context

First, detect the git context for this repository:

1. **Read environment configuration**:
   - Read the `.env` file in the project root to get `MR_PROVIDER` (gitlab or bitbucket)
   - If `.env` doesn't exist, inform the user to run `/mr-init` first

2. **Get repository information**:
   ```bash
   git remote get-url origin
   ```
   - Parse the remote URL to extract:
     - For GitLab: `project_id` (e.g., `group/subgroup/project`)
     - For Bitbucket: `workspace` and `repo_slug` (e.g., `workspace/repo`)

3. **Get current branch**:
   ```bash
   git branch --show-current
   ```

### Step 2: Find Associated MR/PR

Based on the provider detected:

**For GitLab**:
Use the `gitlab_find_mr_by_branch` MCP tool with the detected `project_id` and `source_branch`.

**For Bitbucket**:
Use the `bitbucket_find_pr_by_branch` MCP tool with the detected `workspace`, `repo_slug`, and `source_branch`.

If no MR/PR is found, inform the user that no merge request exists for the current branch.

### Step 3: Fetch MR/PR Data

**For GitLab**:
1. Use `gitlab_get_mr_discussions` to fetch all comments/discussions
2. Use `gitlab_get_mr_diffs` to fetch the code changes

**For Bitbucket**:
1. Use `bitbucket_get_pr_comments` to fetch all comments
2. Use `bitbucket_get_pr_diff` to fetch the code changes

### Step 4: Analyze Comments

For each comment, analyze against these architectural principles:

#### SOLID Principles
- **S**ingle Responsibility: Does the code have one reason to change?
- **O**pen/Closed: Is it open for extension, closed for modification?
- **L**iskov Substitution: Can derived classes substitute base classes?
- **I**nterface Segregation: Are interfaces specific rather than general?
- **D**ependency Inversion: Do high-level modules depend on abstractions?

#### DDD (Domain-Driven Design)
- Bounded Contexts: Are domain boundaries clear?
- Aggregates: Are aggregate roots properly defined?
- Value Objects: Are value objects immutable?
- Domain Events: Are domain events used appropriately?
- Ubiquitous Language: Does the code reflect domain language?

#### Hexagonal Architecture
- Ports & Adapters: Are external dependencies properly isolated?
- Domain Independence: Is the domain free from infrastructure concerns?
- Dependency Direction: Do dependencies point inward?

### Step 5: Classify Each Comment

Classify each comment into:

**Type**:
- `ERROR`: Bug, logic error, runtime issue
- `SECURITY`: Security vulnerability, data exposure risk
- `ARCHITECTURE`: Architectural concern, design issue
- `IMPROVEMENT`: Enhancement suggestion, better approach
- `STYLE`: Code style, formatting, naming
- `NITPICK`: Minor preference, non-essential suggestion

**Verdict**:
- `ACCEPT`: The comment identifies a real issue that should be addressed
  - Criteria: Bug fixes, security vulnerabilities, clear SOLID/DDD/Hexagonal violations
- `REJECT`: The comment should be declined
  - Criteria: Personal preference, already addressed, nitpick without value
- `NEEDS_DISCUSSION`: Requires team discussion
  - Criteria: Major architectural changes, significant trade-offs, team-wide implications

### Step 6: Generate Implementation Plan

Create a file named `MR_{id}_plan.md` with the following structure:

```markdown
# MR Analysis Plan - MR #{mr_id}

## Executive Summary

**MR Title**: {title}
**Branch**: {source_branch} → {target_branch}
**Author**: {author}
**Analysis Date**: {date}
**Provider**: {gitlab|bitbucket}

### Statistics
- Total Comments: {count}
- Accepted: {count}
- Rejected: {count}
- Needs Discussion: {count}

---

## Accepted Changes

### 1. [{type}] {comment_summary}

**Original Comment**: {comment_text}
**Author**: {commenter}
**File**: {file_path}:{line_number}

**Analysis**:
- **Principle Violated**: {SOLID principle / DDD concept / Hexagonal rule}
- **Impact**: {High/Medium/Low}
- **Justification**: {why this should be accepted}

**Implementation Plan**:
1. {step 1}
2. {step 2}
...

**Suggested Code**:
```{language}
// Before
{original_code}

// After
{suggested_code}
```

---

## Rejected Changes

### 1. [{type}] {comment_summary}

**Original Comment**: {comment_text}
**Author**: {commenter}

**Rejection Reason**:
{detailed_justification}

**Response Suggestion**:
> {suggested_response_to_reviewer}

---

## Items Requiring Discussion

### 1. [{type}] {comment_summary}

**Original Comment**: {comment_text}
**Author**: {commenter}

**Discussion Points**:
- {point 1}
- {point 2}

**Trade-offs**:
| Option | Pros | Cons |
|--------|------|------|
| {option A} | {pros} | {cons} |
| {option B} | {pros} | {cons} |

**Recommended Approach**: {recommendation}

---

## Next Steps Checklist

- [ ] Address accepted change 1: {brief description}
- [ ] Address accepted change 2: {brief description}
- [ ] Schedule discussion for item 1: {brief description}
- [ ] Respond to rejected comment 1: {brief description}
- [ ] Update MR description with changes made
- [ ] Request re-review from {reviewers}
```

### Step 7: Present Results

1. Save the plan file to the current directory
2. Provide a summary to the user including:
   - Total comments analyzed
   - Breakdown by verdict (accept/reject/discuss)
   - Most critical issues to address first
   - Estimated complexity of changes

## Error Handling

- If `.env` is missing or incomplete, guide the user to run `/mr-init`
- If no MR/PR is found, suggest checking the branch name or creating an MR
- If API calls fail, provide clear error messages with troubleshooting steps
- If the MR has no comments, inform the user that analysis is complete with no action items

## Output

The command generates:
1. `MR_{id}_plan.md` - Detailed implementation plan
2. Console summary with key findings and next actions
