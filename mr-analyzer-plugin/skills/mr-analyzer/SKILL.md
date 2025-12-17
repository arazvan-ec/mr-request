# MR Analyzer Skill

This skill provides the core functionality for analyzing Merge Request and Pull Request comments against architectural principles.

## Capabilities

This skill enables Claude Code to:
1. Read and parse MR/PR comments from GitLab and Bitbucket
2. Analyze code changes against SOLID, DDD, and Hexagonal principles
3. Classify comments by type and determine verdicts
4. Generate comprehensive implementation plans
5. Produce code suggestions for accepted changes

## Activation

This skill is activated when:
- User runs `/analyze-mr` command
- User asks to analyze merge request comments
- User asks about PR feedback or code review comments

## Workflow

### Phase 1: Context Detection

Use the `git-context-detector` skill to:
1. Detect the MR provider (GitLab or Bitbucket)
2. Extract repository information from git remote
3. Get current branch name
4. Find associated MR/PR

### Phase 2: Data Collection

**For GitLab:**
```
1. Call gitlab_find_mr_by_branch(project_id, branch)
2. Call gitlab_get_mr_discussions(project_id, mr_iid)
3. Call gitlab_get_mr_diffs(project_id, mr_iid)
```

**For Bitbucket:**
```
1. Call bitbucket_find_pr_by_branch(workspace, repo_slug, branch)
2. Call bitbucket_get_pr_comments(workspace, repo_slug, pr_id)
3. Call bitbucket_get_pr_diff(workspace, repo_slug, pr_id)
```

### Phase 3: Comment Analysis

For each comment, analyze using the `architecture-reviewer` and `comment-analyst` agents:

```
Input: {
  comment_text: string,
  file_path: string,
  line_number: number,
  code_context: string,
  diff_content: string
}

Output: {
  type: "ERROR" | "SECURITY" | "ARCHITECTURE" | "IMPROVEMENT" | "STYLE" | "NITPICK",
  verdict: "ACCEPT" | "REJECT" | "NEEDS_DISCUSSION",
  analysis: {
    principle: string,
    reasoning: string,
    impact: string
  },
  implementation: {
    steps: string[],
    code_suggestion: string
  }
}
```

### Phase 4: Plan Generation

Generate `MR_{id}_plan.md` with:

1. **Executive Summary**
   - MR metadata
   - Statistics breakdown
   - Quick overview

2. **Accepted Changes**
   - Comment details
   - Principle violated
   - Implementation plan
   - Code suggestions

3. **Rejected Changes**
   - Comment details
   - Rejection reason
   - Response suggestion

4. **Discussion Items**
   - Comment details
   - Trade-off analysis
   - Recommended approach

5. **Next Steps Checklist**
   - Action items as checkboxes
   - Priority ordering

## Analysis Criteria

### SOLID Violations to Detect

| Principle | Violation Indicators |
|-----------|---------------------|
| SRP | Class > 200 lines, multiple unrelated methods, mixed concerns |
| OCP | Switch on type, hardcoded conditionals, modification for extension |
| LSP | Different behavior in overrides, precondition strengthening |
| ISP | Unused interface methods, fat interfaces, forced implementations |
| DIP | Concrete class dependencies, new keyword abuse, no interfaces |

### DDD Patterns to Verify

| Pattern | Expected Behavior |
|---------|------------------|
| Aggregate | Root controls access, transactions at boundary |
| Value Object | Immutable, equality by value |
| Entity | Has identity, mutable state |
| Repository | Interface in domain, impl in infra |
| Domain Event | Captures state change, immutable |
| Bounded Context | Clear boundaries, separate models |

### Hexagonal Rules to Check

| Rule | Verification |
|------|-------------|
| Dependency Direction | All deps point inward |
| Port Definition | Interfaces for external communication |
| Adapter Isolation | Infrastructure in adapters only |
| Domain Purity | No framework/infra imports in domain |

## Code Suggestion Guidelines

When generating code suggestions:

1. **Match existing style**
   - Follow project conventions
   - Use same formatting
   - Match naming patterns

2. **Minimal changes**
   - Only change what's necessary
   - Don't refactor unrelated code
   - Keep diffs clean

3. **Include context**
   - Show before/after
   - Explain the change
   - Reference the principle

4. **Test considerations**
   - Note if tests need updates
   - Suggest test cases if applicable

## Error Handling

Handle these scenarios gracefully:
- No MR found for branch
- API rate limiting
- Invalid credentials
- Empty comments list
- Large diff files

## Output Examples

### Accepted Change Example

```markdown
### 1. [ARCHITECTURE] Service directly instantiates repository

**Original Comment**:
> "UserService shouldn't create its own UserRepository instance. Use DI."
**Author**: @reviewer
**File**: src/services/UserService.ts:15

**Analysis**:
- **Principle Violated**: Dependency Inversion Principle (DIP)
- **Impact**: High - Makes testing difficult, creates tight coupling
- **Justification**: Direct instantiation violates DIP and makes unit testing impossible without integration setup

**Implementation Plan**:
1. Create IUserRepository interface
2. Inject repository through constructor
3. Update service consumers to provide dependency
4. Update tests to use mock repository

**Suggested Code**:
```typescript
// Before
class UserService {
  private repo = new UserRepository();
}

// After
class UserService {
  constructor(private readonly repo: IUserRepository) {}
}
```
```

### Rejected Change Example

```markdown
### 1. [STYLE] Use forEach instead of for-of

**Original Comment**:
> "Consider using forEach here for consistency"
**Author**: @reviewer

**Rejection Reason**:
The for-of loop is used intentionally here because:
1. It allows early return/break which is needed for this logic
2. forEach cannot be broken out of
3. Project style guide allows both patterns

**Response Suggestion**:
> "Thanks for the suggestion! I'm using for-of here specifically because I need the ability to break early on line 45. forEach doesn't support early termination. Happy to discuss if you see a cleaner approach!"
```

## Integration Points

This skill integrates with:
- `git-context-detector` skill for repository detection
- `architecture-reviewer` agent for architectural analysis
- `comment-analyst` agent for comment classification
- GitLab MCP server for GitLab operations
- Bitbucket MCP server for Bitbucket operations
