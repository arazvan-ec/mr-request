#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";

// Bitbucket API configuration
const BITBUCKET_USERNAME = process.env.BITBUCKET_USERNAME || "";
const BITBUCKET_APP_PASSWORD = process.env.BITBUCKET_APP_PASSWORD || "";
const BITBUCKET_URL =
  process.env.BITBUCKET_URL || "https://api.bitbucket.org/2.0";

// Types
interface BitbucketPR {
  id: number;
  title: string;
  description: string;
  state: string;
  source: {
    branch: { name: string };
    repository: { full_name: string };
  };
  destination: {
    branch: { name: string };
    repository: { full_name: string };
  };
  author: {
    display_name: string;
    nickname: string;
    account_id: string;
  };
  links: {
    html: { href: string };
    diff: { href: string };
  };
  created_on: string;
  updated_on: string;
}

interface BitbucketComment {
  id: number;
  content: { raw: string; markup: string; html: string };
  user: {
    display_name: string;
    nickname: string;
    account_id: string;
  };
  created_on: string;
  updated_on: string;
  deleted: boolean;
  inline?: {
    path: string;
    from?: number;
    to?: number;
  };
  parent?: { id: number };
}

interface BitbucketPaginatedResponse<T> {
  values: T[];
  pagelen: number;
  size?: number;
  page?: number;
  next?: string;
}

// HTTP helper for Bitbucket API
async function bitbucketFetch<T>(endpoint: string): Promise<T> {
  const url = endpoint.startsWith("http") ? endpoint : `${BITBUCKET_URL}${endpoint}`;
  const auth = Buffer.from(
    `${BITBUCKET_USERNAME}:${BITBUCKET_APP_PASSWORD}`
  ).toString("base64");

  const response = await fetch(url, {
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Bitbucket API error: ${response.status} ${response.statusText} - ${errorText}`
    );
  }

  return response.json() as Promise<T>;
}

// Fetch all pages of a paginated response
async function fetchAllPages<T>(endpoint: string): Promise<T[]> {
  const results: T[] = [];
  let url: string | undefined = endpoint.startsWith("http")
    ? endpoint
    : `${BITBUCKET_URL}${endpoint}`;

  while (url) {
    const response = await bitbucketFetch<BitbucketPaginatedResponse<T>>(url);
    results.push(...response.values);
    url = response.next;
  }

  return results;
}

// Tool implementations
async function listPullRequests(
  workspace: string,
  repoSlug: string,
  state: string = "OPEN"
): Promise<BitbucketPR[]> {
  const stateFilter = state !== "ALL" ? `&state=${state}` : "";
  return fetchAllPages<BitbucketPR>(
    `/repositories/${workspace}/${repoSlug}/pullrequests?pagelen=50${stateFilter}`
  );
}

async function findPRByBranch(
  workspace: string,
  repoSlug: string,
  sourceBranch: string
): Promise<BitbucketPR | null> {
  // First try open PRs
  const openPRs = await listPullRequests(workspace, repoSlug, "OPEN");
  const matchingPR = openPRs.find(
    (pr) => pr.source.branch.name === sourceBranch
  );

  if (matchingPR) {
    return matchingPR;
  }

  // If not found, try all states
  const allPRs = await listPullRequests(workspace, repoSlug, "ALL");
  return allPRs.find((pr) => pr.source.branch.name === sourceBranch) || null;
}

async function getPRComments(
  workspace: string,
  repoSlug: string,
  prId: number
): Promise<BitbucketComment[]> {
  return fetchAllPages<BitbucketComment>(
    `/repositories/${workspace}/${repoSlug}/pullrequests/${prId}/comments?pagelen=100`
  );
}

async function getPRDiff(
  workspace: string,
  repoSlug: string,
  prId: number
): Promise<string> {
  const url = `${BITBUCKET_URL}/repositories/${workspace}/${repoSlug}/pullrequests/${prId}/diff`;
  const auth = Buffer.from(
    `${BITBUCKET_USERNAME}:${BITBUCKET_APP_PASSWORD}`
  ).toString("base64");

  const response = await fetch(url, {
    headers: {
      Authorization: `Basic ${auth}`,
      Accept: "text/plain",
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Bitbucket API error: ${response.status} ${response.statusText} - ${errorText}`
    );
  }

  return response.text();
}

async function getPRDetails(
  workspace: string,
  repoSlug: string,
  prId: number
): Promise<BitbucketPR> {
  return bitbucketFetch<BitbucketPR>(
    `/repositories/${workspace}/${repoSlug}/pullrequests/${prId}`
  );
}

// Define tools
const tools: Tool[] = [
  {
    name: "bitbucket_list_pull_requests",
    description:
      "List Pull Requests for a Bitbucket repository. Can filter by state.",
    inputSchema: {
      type: "object" as const,
      properties: {
        workspace: {
          type: "string",
          description: "Bitbucket workspace (usually username or team name)",
        },
        repo_slug: {
          type: "string",
          description: "Repository slug (name)",
        },
        state: {
          type: "string",
          description:
            "PR state filter: OPEN, MERGED, DECLINED, SUPERSEDED, or ALL (default: OPEN)",
          enum: ["OPEN", "MERGED", "DECLINED", "SUPERSEDED", "ALL"],
        },
      },
      required: ["workspace", "repo_slug"],
    },
  },
  {
    name: "bitbucket_find_pr_by_branch",
    description:
      "Find a Bitbucket Pull Request by source branch name. Returns the PR details if found.",
    inputSchema: {
      type: "object" as const,
      properties: {
        workspace: {
          type: "string",
          description: "Bitbucket workspace (usually username or team name)",
        },
        repo_slug: {
          type: "string",
          description: "Repository slug (name)",
        },
        source_branch: {
          type: "string",
          description: "Source branch name to search for",
        },
      },
      required: ["workspace", "repo_slug", "source_branch"],
    },
  },
  {
    name: "bitbucket_get_pr_comments",
    description:
      "Get all comments from a Bitbucket Pull Request. Returns both general and inline comments.",
    inputSchema: {
      type: "object" as const,
      properties: {
        workspace: {
          type: "string",
          description: "Bitbucket workspace (usually username or team name)",
        },
        repo_slug: {
          type: "string",
          description: "Repository slug (name)",
        },
        pr_id: {
          type: "number",
          description: "Pull Request ID",
        },
      },
      required: ["workspace", "repo_slug", "pr_id"],
    },
  },
  {
    name: "bitbucket_get_pr_diff",
    description:
      "Get the diff/changes from a Bitbucket Pull Request. Returns the raw diff.",
    inputSchema: {
      type: "object" as const,
      properties: {
        workspace: {
          type: "string",
          description: "Bitbucket workspace (usually username or team name)",
        },
        repo_slug: {
          type: "string",
          description: "Repository slug (name)",
        },
        pr_id: {
          type: "number",
          description: "Pull Request ID",
        },
      },
      required: ["workspace", "repo_slug", "pr_id"],
    },
  },
  {
    name: "bitbucket_get_pr_details",
    description:
      "Get detailed information about a specific Bitbucket Pull Request.",
    inputSchema: {
      type: "object" as const,
      properties: {
        workspace: {
          type: "string",
          description: "Bitbucket workspace (usually username or team name)",
        },
        repo_slug: {
          type: "string",
          description: "Repository slug (name)",
        },
        pr_id: {
          type: "number",
          description: "Pull Request ID",
        },
      },
      required: ["workspace", "repo_slug", "pr_id"],
    },
  },
];

// Create and configure server
const server = new Server(
  {
    name: "mcp-bitbucket",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Handle list tools request
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "bitbucket_list_pull_requests": {
        const { workspace, repo_slug, state = "OPEN" } = args as {
          workspace: string;
          repo_slug: string;
          state?: string;
        };
        const prs = await listPullRequests(workspace, repo_slug, state);

        const formattedPRs = prs.map((pr) => ({
          id: pr.id,
          title: pr.title,
          state: pr.state,
          source_branch: pr.source.branch.name,
          target_branch: pr.destination.branch.name,
          author: pr.author.display_name,
          url: pr.links.html.href,
        }));

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  total: prs.length,
                  pull_requests: formattedPRs,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case "bitbucket_find_pr_by_branch": {
        const { workspace, repo_slug, source_branch } = args as {
          workspace: string;
          repo_slug: string;
          source_branch: string;
        };
        const pr = await findPRByBranch(workspace, repo_slug, source_branch);

        if (!pr) {
          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify(
                  {
                    found: false,
                    message: `No Pull Request found for branch '${source_branch}' in ${workspace}/${repo_slug}`,
                  },
                  null,
                  2
                ),
              },
            ],
          };
        }

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  found: true,
                  pr: {
                    id: pr.id,
                    title: pr.title,
                    description: pr.description,
                    state: pr.state,
                    source_branch: pr.source.branch.name,
                    target_branch: pr.destination.branch.name,
                    author: pr.author,
                    url: pr.links.html.href,
                    created_on: pr.created_on,
                    updated_on: pr.updated_on,
                  },
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case "bitbucket_get_pr_comments": {
        const { workspace, repo_slug, pr_id } = args as {
          workspace: string;
          repo_slug: string;
          pr_id: number;
        };
        const comments = await getPRComments(workspace, repo_slug, pr_id);

        // Separate inline and general comments
        const inlineComments = comments.filter((c) => c.inline && !c.deleted);
        const generalComments = comments.filter((c) => !c.inline && !c.deleted);

        const formatComment = (c: BitbucketComment) => ({
          id: c.id,
          author: c.user.display_name,
          body: c.content.raw,
          created_on: c.created_on,
          updated_on: c.updated_on,
          is_reply: !!c.parent,
          parent_id: c.parent?.id || null,
          inline: c.inline
            ? {
                file: c.inline.path,
                from_line: c.inline.from,
                to_line: c.inline.to,
              }
            : null,
        });

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  total_comments: comments.filter((c) => !c.deleted).length,
                  inline_comments: inlineComments.map(formatComment),
                  general_comments: generalComments.map(formatComment),
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case "bitbucket_get_pr_diff": {
        const { workspace, repo_slug, pr_id } = args as {
          workspace: string;
          repo_slug: string;
          pr_id: number;
        };
        const diff = await getPRDiff(workspace, repo_slug, pr_id);

        // Parse diff to extract file changes
        const files: Array<{
          path: string;
          type: string;
        }> = [];
        const diffLines = diff.split("\n");

        for (const line of diffLines) {
          if (line.startsWith("diff --git")) {
            const match = line.match(/diff --git a\/(.*) b\/(.*)/);
            if (match) {
              files.push({
                path: match[2],
                type: "modified",
              });
            }
          } else if (line.startsWith("new file")) {
            if (files.length > 0) {
              files[files.length - 1].type = "added";
            }
          } else if (line.startsWith("deleted file")) {
            if (files.length > 0) {
              files[files.length - 1].type = "deleted";
            }
          } else if (line.startsWith("rename from")) {
            if (files.length > 0) {
              files[files.length - 1].type = "renamed";
            }
          }
        }

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  total_files: files.length,
                  files: files,
                  raw_diff: diff,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      case "bitbucket_get_pr_details": {
        const { workspace, repo_slug, pr_id } = args as {
          workspace: string;
          repo_slug: string;
          pr_id: number;
        };
        const pr = await getPRDetails(workspace, repo_slug, pr_id);

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  id: pr.id,
                  title: pr.title,
                  description: pr.description,
                  state: pr.state,
                  source_branch: pr.source.branch.name,
                  target_branch: pr.destination.branch.name,
                  author: pr.author,
                  url: pr.links.html.href,
                  created_on: pr.created_on,
                  updated_on: pr.updated_on,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      default:
        return {
          content: [
            {
              type: "text" as const,
              text: `Unknown tool: ${name}`,
            },
          ],
          isError: true,
        };
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      content: [
        {
          type: "text" as const,
          text: `Error executing ${name}: ${errorMessage}`,
        },
      ],
      isError: true,
    };
  }
});

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Bitbucket MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
